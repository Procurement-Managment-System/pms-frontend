FROM node:22-alpine AS development

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

EXPOSE 5173

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]

FROM development AS build
ENV VITE_API_BASE_URL=/backend
RUN npm run build

# Render uses the default Dockerfile. The production droplet uses Dockerfile.prod.
FROM caddy:2-alpine
COPY Caddyfile.render /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
EXPOSE 10000
