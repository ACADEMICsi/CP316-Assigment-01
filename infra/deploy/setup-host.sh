#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/home/ombeni/Dev/sdss"

echo "==> 1. Adding Adoptium repo for Java 21 (Debian 12 bookworm)"
mkdir -p /etc/apt/keyrings
curl -fsSL https://packages.adoptium.net/artifactory/api/gpg/key/public \
  | gpg --dearmor --yes -o /etc/apt/keyrings/adoptium.gpg
echo "deb [signed-by=/etc/apt/keyrings/adoptium.gpg] https://packages.adoptium.net/artifactory/deb bookworm main" \
  > /etc/apt/sources.list.d/adoptium.list

echo "==> 2. Installing Java 21, Maven, and Node.js 22"
apt-get update
apt-get install -y temurin-21-jdk maven nodejs

JAVA21_BIN="/usr/lib/jvm/temurin-21-jdk-amd64/bin/java"
JAVAC21_BIN="/usr/lib/jvm/temurin-21-jdk-amd64/bin/javac"
if [ -x "$JAVA21_BIN" ]; then
  update-alternatives --set java "$JAVA21_BIN"
fi
if [ -x "$JAVAC21_BIN" ]; then
  update-alternatives --set javac "$JAVAC21_BIN"
fi

echo "==> 3. Configuring frontend web root & systemd service"
mkdir -p /var/www/sdss-frontend
chown -R ombeni:www-data /var/www/sdss-frontend
chmod 755 /var/www/sdss-frontend
cp "$APP_DIR/infra/deploy/sdss-backend.service" /etc/systemd/system/sdss-backend.service
systemctl daemon-reload
systemctl enable sdss-backend

echo "==> 4. Configuring narrow sudoers rule for CI/CD restarts"
cat > /etc/sudoers.d/sdss-deploy <<'SUDOERS'
ombeni ALL=(root) NOPASSWD: /usr/bin/systemctl restart sdss-backend, /usr/bin/systemctl status sdss-backend, /usr/bin/journalctl -u sdss-backend *
SUDOERS
chmod 440 /etc/sudoers.d/sdss-deploy
visudo -cf /etc/sudoers.d/sdss-deploy

echo "==> 5. Installing Nginx site configs & attaching existing Certbot TLS cert"
cp "$APP_DIR/infra/deploy/nginx-app.sdss.smerck.info.conf" /etc/nginx/sites-available/app.sdss.smerck.info
cp "$APP_DIR/infra/deploy/nginx-api.sdss.smerck.info.conf" /etc/nginx/sites-available/api.sdss.smerck.info
ln -sf /etc/nginx/sites-available/app.sdss.smerck.info /etc/nginx/sites-enabled/app.sdss.smerck.info
ln -sf /etc/nginx/sites-available/api.sdss.smerck.info /etc/nginx/sites-enabled/api.sdss.smerck.info
nginx -t
systemctl reload nginx

certbot install --nginx --cert-name app.sdss.smerck.info --redirect --non-interactive

echo "==> 6. Verification"
java -version
mvn -version
node -v
npm -v
echo "Host setup complete!"
