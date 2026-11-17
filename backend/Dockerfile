# Backend DUCHOME (Express + Prisma) cho docker-compose.yml ở thư mục gốc.
# Khi khởi động: áp migration có sẵn -> seed (admin, tài khoản mẫu, tiện nghi; chạy lại không trùng) -> chạy server.
FROM node:24-bookworm-slim

# Prisma cần openssl
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Cài thư viện trước (tận dụng cache khi chỉ sửa code). Cần cả prisma CLI (devDependency) để chạy migrate deploy.
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci && npx prisma generate

COPY src ./src

ENV NODE_ENV=production
EXPOSE 5000

CMD ["sh", "-c", "npx prisma migrate deploy && node prisma/seed.js && exec node src/server.js"]
