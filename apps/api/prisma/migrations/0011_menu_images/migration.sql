ALTER TABLE menu_items
  ADD COLUMN image_data BYTEA,
  ADD COLUMN image_key CHAR(64),
  ADD CONSTRAINT menu_items_image_consistent CHECK (
    (image_data IS NULL AND image_key IS NULL) OR
    (image_data IS NOT NULL AND image_key IS NOT NULL AND octet_length(image_data) <= 2097152)
  );
