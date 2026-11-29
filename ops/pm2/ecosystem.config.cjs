// pm2 processes for the PSF server (run as psfuser from the repository root):
//   pm2 start ops/pm2/ecosystem.config.cjs && pm2 save
// tools/deploy.sh reloads them after each update. Names match the existing server.
const path = require("path");
const root = path.resolve(__dirname, "..", "..");

module.exports = {
  apps: [
    {
      name: "psf-api",
      cwd: path.join(root, "api"),
      script: "./run.sh",
      interpreter: "bash",
      env: { API_WORKERS: "2" },
      max_memory_restart: "700M",
      exp_backoff_restart_delay: 2000,
    },
    {
      name: "accounts-web",
      cwd: path.join(root, "web"),
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3000 -H 127.0.0.1",
      env: { NODE_ENV: "production" },
      max_memory_restart: "600M",
      exp_backoff_restart_delay: 2000,
    },
    {
      name: "psf-web",
      cwd: path.join(root, "web-apex"),
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3001 -H 127.0.0.1",
      env: { NODE_ENV: "production" },
      max_memory_restart: "600M",
      exp_backoff_restart_delay: 2000,
    },
  ],
};
