# Frontend DUCHOME: build React (Vite) rồi phục vụ bằng nginx, nginx chuyển tiếp /api và /uploads sang backend.
# Giai đoạn 1: build
FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# API cùng máy chủ với trang web (nginx chuyển tiếp) nên dùng đường dẫn tương đối
ARG VITE_API_URL=/api
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# Giai đoạn 2: phục vụ file tĩnh
FROM nginx:1.29-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
