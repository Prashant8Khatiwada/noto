.PHONY: dev db migrate stop

# Start the database, then the app
dev: db
	pnpm dev

# Start the database and wait until it accepts connections
db:
	docker start noto-postgres
	@for i in $$(seq 30); do \
		docker exec noto-postgres pg_isready -q -h 127.0.0.1 -U noto -d noto_dev && exit 0; \
		sleep 1; \
	done; echo "The database did not start within 30 seconds."; exit 1

# Apply new migrations
migrate: db
	pnpm prisma migrate deploy

# Stop the database (data is kept)
stop:
	docker stop noto-postgres
