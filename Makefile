.PHONY: dev db migrate stop

# Start the database, then the app
dev: db
	pnpm dev

# Start the database and wait until it accepts connections
db:
	docker start noto-postgres
	timeout 30 sh -c 'until docker exec noto-postgres pg_isready -q -h 127.0.0.1 -U noto -d noto_dev; do sleep 1; done'

# Apply new migrations
migrate: db
	pnpm prisma migrate deploy

# Stop the database (data is kept)
stop:
	docker stop noto-postgres
