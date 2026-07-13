.PHONY: setup dev build start docker clean

setup:
	npm install
	node setup.mjs

dev:
	npm run dev

build:
	npm run build

# BODY_SIZE_LIMIT: adapter-node defaults to 512KB, far below the 50MB
# per-photo upload limit the app advertises (matches the Dockerfile)
start: build
	BODY_SIZE_LIMIT=256M node build

docker:
	docker compose up --build -d

docker-down:
	docker compose down

clean:
	rm -rf build .svelte-kit node_modules
