# Stage 1: build the Angular app with Node. Only the result (static files) goes to stage 2,
# so the final image has no Node, no node_modules and no source code.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: serve the files with Nginx, as a non-root user (the "unprivileged" image listens on 8080).
FROM nginxinc/nginx-unprivileged:1.29-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/healthy-for-all/browser /usr/share/nginx/html
EXPOSE 8080
