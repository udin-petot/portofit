-- New accounts start on Asia/Jakarta instead of UTC. Existing rows keep the timezone they have.

ALTER TABLE "user" ALTER COLUMN "timezone" SET DEFAULT 'Asia/Jakarta';
