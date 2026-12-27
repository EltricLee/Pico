FROM node:24-alpine
WORKDIR /app
COPY package.json server.js agent.js ./
COPY public ./public
ENV HOST=0.0.0.0 PORT=8080
USER node
EXPOSE 8080
CMD ["node", "server.js"]
