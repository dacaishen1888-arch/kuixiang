// 创建第一位管理员。口令、用户名和密码只从环境变量读取，不要写进仓库。
// ADMIN_BOOTSTRAP_TOKEN 必须与 Worker 里的同名变量一致。
const token = process.env.ADMIN_BOOTSTRAP_TOKEN ?? '';
const username = process.env.ADMIN_USERNAME ?? '';
const password = process.env.ADMIN_PASSWORD ?? '';
const base = (process.env.ADMIN_API_BASE ?? 'http://127.0.0.1:8788').replace(/\/$/, '');

if (!token || !username || !password) {
  console.error('需要 ADMIN_BOOTSTRAP_TOKEN、ADMIN_USERNAME 和 ADMIN_PASSWORD。不会使用仓库里的默认密码。');
  process.exit(1);
}

const response = await fetch(`${base}/api/admin/bootstrap`, {
  method: 'POST',
  headers: {
    'content-type': 'application/json',
    authorization: `Bearer ${token}`,
  },
  body: JSON.stringify({ username, password }),
});
const body = await response.json().catch(() => ({}));
console.log(response.status, JSON.stringify(body));
if (!response.ok) process.exit(1);
