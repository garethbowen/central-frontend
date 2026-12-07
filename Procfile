vite: vite dev
build: BUILD_APP=central vite build && BUILD_APP=forms vite build
nginx: docker run --rm --publish 127.0.0.1:8686:8686 --add-host=host.docker.internal:host-gateway -v "$PWD/nginx-conf":/etc/nginx/ -v "$PWD/.nginx":/etc/nginx/.nginx -v "$PWD/dist":/dist nginx:1.31.9
