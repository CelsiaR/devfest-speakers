# DevFest Madurai Speaker Kit — static site served by nginx on Cloud Run
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html app.js config.js speakers.js styles.css og.png /usr/share/nginx/html/
COPY assets /usr/share/nginx/html/assets
COPY photos /usr/share/nginx/html/photos
# Cloud Run sends traffic to $PORT (8080)
EXPOSE 8080
