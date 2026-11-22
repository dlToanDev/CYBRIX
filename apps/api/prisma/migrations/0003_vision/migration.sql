-- CreateEnum
CREATE TYPE "CameraSourceType" AS ENUM ('VIDEO_FILE', 'RTSP', 'SIMULATED');

-- CreateEnum
CREATE TYPE "CameraStatus" AS ENUM ('ACTIVE', 'DISABLED');

-- CreateEnum
CREATE TYPE "CameraHealth" AS ENUM ('OK', 'STALE', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "SeatOccupancy" AS ENUM ('EMPTY', 'OCCUPIED', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "ObservationSource" AS ENUM ('CAMERA', 'VIDEO_DEMO', 'SIMULATED');

-- CreateTable
CREATE TABLE "cameras" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "source_type" "CameraSourceType" NOT NULL,
    "source_ref_encrypted" TEXT NOT NULL,
    "status" "CameraStatus" NOT NULL DEFAULT 'ACTIVE',
    "last_seen_at" TIMESTAMPTZ(3),
    "health" "CameraHealth" NOT NULL DEFAULT 'UNKNOWN',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cameras_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "camera_seat_regions" (
    "id" UUID NOT NULL,
    "camera_id" UUID NOT NULL,
    "seat_id" UUID NOT NULL,
    "polygon" JSONB NOT NULL,

    CONSTRAINT "camera_seat_regions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seat_observations" (
    "id" UUID NOT NULL,
    "event_id" TEXT NOT NULL,
    "camera_id" UUID NOT NULL,
    "seat_id" UUID NOT NULL,
    "occupancy" "SeatOccupancy" NOT NULL,
    "confidence" DECIMAL(4,3) NOT NULL,
    "observed_at" TIMESTAMPTZ(3) NOT NULL,
    "received_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "source" "ObservationSource" NOT NULL,
    "is_stale" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "seat_observations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seat_current_states" (
    "seat_id" UUID NOT NULL,
    "camera_id" UUID NOT NULL,
    "occupancy" "SeatOccupancy" NOT NULL,
    "confidence" DECIMAL(4,3) NOT NULL,
    "last_observed_at" TIMESTAMPTZ(3) NOT NULL,
    "state_since" TIMESTAMPTZ(3) NOT NULL,
    "occupied_since" TIMESTAMPTZ(3),
    "source" "ObservationSource" NOT NULL,

    CONSTRAINT "seat_current_states_pkey" PRIMARY KEY ("seat_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "cameras_code_key" ON "cameras"("code");

-- CreateIndex
CREATE UNIQUE INDEX "camera_seat_regions_camera_id_seat_id_key" ON "camera_seat_regions"("camera_id", "seat_id");

-- CreateIndex
CREATE UNIQUE INDEX "seat_observations_event_id_key" ON "seat_observations"("event_id");

-- CreateIndex
CREATE INDEX "seat_observations_seat_id_observed_at_idx" ON "seat_observations"("seat_id", "observed_at");

-- AddForeignKey
ALTER TABLE "camera_seat_regions" ADD CONSTRAINT "camera_seat_regions_camera_id_fkey" FOREIGN KEY ("camera_id") REFERENCES "cameras"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "camera_seat_regions" ADD CONSTRAINT "camera_seat_regions_seat_id_fkey" FOREIGN KEY ("seat_id") REFERENCES "seats"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seat_observations" ADD CONSTRAINT "seat_observations_camera_id_fkey" FOREIGN KEY ("camera_id") REFERENCES "cameras"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seat_observations" ADD CONSTRAINT "seat_observations_seat_id_fkey" FOREIGN KEY ("seat_id") REFERENCES "seats"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seat_current_states" ADD CONSTRAINT "seat_current_states_seat_id_fkey" FOREIGN KEY ("seat_id") REFERENCES "seats"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seat_current_states" ADD CONSTRAINT "seat_current_states_camera_id_fkey" FOREIGN KEY ("camera_id") REFERENCES "cameras"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE seat_observations ADD CONSTRAINT observation_confidence_range CHECK (confidence >= 0 AND confidence <= 1);
ALTER TABLE seat_current_states ADD CONSTRAINT state_confidence_range CHECK (confidence >= 0 AND confidence <= 1);
CREATE TRIGGER seat_observations_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON seat_observations FOR EACH STATEMENT EXECUTE FUNCTION forbid_mutation();
