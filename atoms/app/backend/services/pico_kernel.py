"""Linux 单线程 worker 的不可逆系统调用白名单。无文件、网络或进程操作。"""
import ctypes as c
import errno
import os
import socket
import sys

# Linux UAPI: prctl、seccomp、classic BPF。
PR_SET_NO_NEW_PRIVS = 38
PR_GET_NO_NEW_PRIVS = 39
PR_SET_SECCOMP = 22
PR_GET_SECCOMP = 21
FILTER = 2
ALLOW = 0x7fff0000
DENY = 0x00050000 | errno.EPERM
KILL = 0x80000000
# 仅支持经核对的原生 x86_64 ABI，不接受 x32 或其他架构。
SYSCALLS = {'brk':12, 'munmap':11, 'mremap':25, 'madvise':28,
            'clock_gettime':228, 'gettimeofday':96, 'time':201,
            'rt_sigreturn':15, 'exit':60, 'exit_group':231}


class Comparison(c.Structure):
    _fields_ = [('arg',c.c_uint),('op',c.c_uint),('a',c.c_uint64),('b',c.c_uint64)]


class Instruction(c.Structure):
    _fields_ = [('code',c.c_ushort),('yes',c.c_ubyte),('no',c.c_ubyte),('value',c.c_uint)]


class Filter(c.Structure):
    _fields_ = [('length',c.c_ushort),('ops',c.POINTER(Instruction))]


def require(ok):
    if not ok:
        raise RuntimeError('kernel restriction unavailable')


def library_filter(lib):
    lib.seccomp_init.argtypes = [c.c_uint]
    lib.seccomp_init.restype = c.c_void_p
    lib.seccomp_rule_add_array.argtypes = [c.c_void_p,c.c_uint,c.c_int,c.c_uint,c.POINTER(Comparison)]
    lib.seccomp_load.argtypes = [c.c_void_p]
    lib.seccomp_release.argtypes = [c.c_void_p]
    lib.seccomp_release.restype = None
    ctx = lib.seccomp_init(DENY)
    require(ctx)
    try:
        def allow(number, *rules):
            args = (Comparison*len(rules))(*rules)
            require(lib.seccomp_rule_add_array(ctx,ALLOW,number,len(args),args)==0)
        for number in SYSCALLS.values():
            allow(number)
        # SCMP_CMP_EQ: write 只允许写回匿名状态管道；无可执行内存映射。
        allow(1, Comparison(0,4,1,0))
        allow(9, Comparison(2,7,4,0), Comparison(3,7,0x20,0x20))
        require(lib.seccomp_load(ctx)==0)
    finally:
        lib.seccomp_release(ctx)


def builtin_filter(prctl):
    # 无动态库时使用内核原生过滤器；同一白名单，默认 EPERM。
    load = lambda offset: Instruction(0x20,0,0,offset)
    equal = lambda value,yes,no: Instruction(0x15,yes,no,value)
    ret = lambda action: Instruction(0x06,0,0,action)
    mask = lambda value: Instruction(0x54,0,0,value)
    ops=[load(4),equal(0xc000003e,1,0),ret(KILL),load(0)]
    for nr in SYSCALLS.values():
        ops.extend([equal(nr,0,1),ret(ALLOW)])
    ops.extend([equal(1,0,4),load(16),equal(1,0,1),ret(ALLOW),ret(DENY),
                equal(9,0,7),load(32),mask(4),equal(0,0,4),load(40),mask(0x20),
                equal(0x20,0,1),ret(ALLOW),ret(DENY)])
    buf=(Instruction*len(ops))(*ops)
    program=Filter(len(ops),buf)
    require(prctl(PR_SET_SECCOMP,FILTER,c.addressof(program),0,0)==0)


def lock_down():
    require(sys.platform=='linux' and os.uname().machine=='x86_64' and c.sizeof(c.c_void_p)==8)
    libc=c.CDLL(None,use_errno=True)
    prctl=libc.prctl
    prctl.argtypes=[c.c_int]+[c.c_ulong]*4
    try:
        lib=c.CDLL('libseccomp.so.2',use_errno=True)
    except OSError:
        lib=None
    require(prctl(PR_SET_NO_NEW_PRIVS,1,0,0,0)==0)
    require(prctl(PR_GET_NO_NEW_PRIVS,0,0,0,0)==1)
    os.close(0)
    os.close(2)
    if lib is None:
        builtin_filter(prctl)
    else:
        library_filter(lib)
    # 每个任务都实际尝试创建未连接套接字和只读打开空设备。两者必须由内核拒绝。
    for operation in (lambda:socket.socket(socket.AF_INET,socket.SOCK_STREAM),
                      lambda:os.open(os.devnull,os.O_RDONLY)):
        try:
            operation()
        except OSError as exc:
            require(exc.errno==errno.EPERM)
        else:
            raise RuntimeError('kernel probe failed')
    return 'libseccomp' if lib is not None else 'seccomp-bpf'
