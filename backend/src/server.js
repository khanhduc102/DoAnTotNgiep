const checkEnv = require('./config/env');

checkEnv();

const app = require('./app');

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`DUCHOME API đang chạy tại http://localhost:${PORT}/api`);
});
