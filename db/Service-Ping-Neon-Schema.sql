-- Apply after Managed Better Auth and the Neon Data API are enabled.
CREATE SCHEMA service_ping_private;
REVOKE ALL ON SCHEMA service_ping_private FROM PUBLIC, anonymous, authenticated;

CREATE TABLE public.technicians (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES neon_auth."user" (id) ON DELETE CASCADE,
    name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
    phone text NOT NULL CHECK (char_length(btrim(phone)) BETWEEN 5 AND 25),
    specialty text NOT NULL DEFAULT '' CHECK (char_length(specialty) <= 60),
    visiting_fee_inr integer NOT NULL DEFAULT 0 CHECK (visiting_fee_inr BETWEEN 0 AND 100000),
    notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 500),
    created_at timestamptz NOT NULL DEFAULT now(),
    quota_slot smallint NOT NULL CHECK (quota_slot BETWEEN 1 AND 40),
    UNIQUE (user_id, id),
    UNIQUE (user_id, quota_slot)
);

CREATE TABLE public.appliances (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES neon_auth."user" (id) ON DELETE CASCADE,
    technician_id uuid,
    name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
    category text NOT NULL DEFAULT 'other' CHECK (char_length(btrim(category)) BETWEEN 1 AND 100),
    room text NOT NULL DEFAULT '' CHECK (char_length(room) <= 50),
    brand text NOT NULL DEFAULT '' CHECK (char_length(brand) <= 100),
    model text NOT NULL DEFAULT '' CHECK (char_length(model) <= 100),
    serial_number text NOT NULL DEFAULT '' CHECK (char_length(serial_number) <= 100),
    barcode text NOT NULL DEFAULT '' CHECK (char_length(barcode) <= 4096),
    description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 500),
    spec_notes text NOT NULL DEFAULT '' CHECK (char_length(spec_notes) <= 500),
    purchase_date date,
    return_window_end date,
    main_warranty_expiry date,
    component_warranty_label text NOT NULL DEFAULT '' CHECK (char_length(component_warranty_label) <= 60),
    component_warranty_expiry date,
    service_interval_months smallint CHECK (service_interval_months BETWEEN 1 AND 60),
    last_service_date date,
    next_service_due date,
    has_photo boolean NOT NULL DEFAULT false,
    is_archived boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    quota_slot smallint NOT NULL CHECK (quota_slot BETWEEN 1 AND 40),
    UNIQUE (user_id, id),
    UNIQUE (user_id, quota_slot),
    FOREIGN KEY (user_id, technician_id) REFERENCES public.technicians (user_id, id)
        ON DELETE SET NULL (technician_id)
);

CREATE TABLE public.appliance_photos (
    appliance_id uuid PRIMARY KEY,
    user_id uuid NOT NULL DEFAULT auth.uid(),
    mime_type text NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
    data_base64 text NOT NULL,
    FOREIGN KEY (user_id, appliance_id) REFERENCES public.appliances (user_id, id) ON DELETE CASCADE,
    CONSTRAINT appliance_photos_size CHECK (
        CASE WHEN char_length(data_base64) BETWEEN 4 AND 200000
          AND char_length(data_base64) % 4 = 0
          AND data_base64 ~ '^[A-Za-z0-9+/]+={0,2}$'
        THEN octet_length(decode(data_base64, 'base64')) BETWEEN 1 AND 150000
        ELSE false END
    )
);

CREATE TABLE public.service_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL DEFAULT auth.uid(),
    appliance_id uuid NOT NULL,
    service_date date NOT NULL,
    cost_inr integer NOT NULL DEFAULT 0 CHECK (cost_inr BETWEEN 0 AND 10000000),
    notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 500),
    created_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (user_id, appliance_id) REFERENCES public.appliances (user_id, id) ON DELETE CASCADE
);

CREATE INDEX appliances_technician_idx ON public.appliances (user_id, technician_id);
CREATE INDEX service_logs_history_idx ON public.service_logs (user_id, appliance_id, service_date DESC);

-- The unique, bounded slot enforces the 40-row cap even under concurrent writes.
CREATE FUNCTION service_ping_private.assign_quota_slot() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(TG_TABLE_NAME || ':' || NEW.user_id::text, 0));
    EXECUTE pg_catalog.format(
        'SELECT min(candidate) FROM pg_catalog.generate_series(1, 40) AS slot(candidate)
         WHERE NOT EXISTS (SELECT 1 FROM %I.%I WHERE user_id = $1 AND quota_slot = candidate)',
        TG_TABLE_SCHEMA, TG_TABLE_NAME
    ) INTO NEW.quota_slot USING NEW.user_id;
    IF NEW.quota_slot IS NULL THEN
        RAISE EXCEPTION 'The maximum of 40 % has been reached.', TG_TABLE_NAME USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER technicians_assign_quota BEFORE INSERT ON public.technicians
    FOR EACH ROW EXECUTE FUNCTION service_ping_private.assign_quota_slot();
CREATE TRIGGER appliances_assign_quota BEFORE INSERT ON public.appliances
    FOR EACH ROW EXECUTE FUNCTION service_ping_private.assign_quota_slot();

CREATE FUNCTION service_ping_private.sync_photo_flag() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    IF TG_OP = 'DELETE' OR (TG_OP = 'UPDATE' AND OLD.appliance_id <> NEW.appliance_id) THEN
        UPDATE public.appliances SET has_photo = false WHERE id = OLD.appliance_id AND user_id = OLD.user_id;
    END IF;
    IF TG_OP <> 'DELETE' THEN
        UPDATE public.appliances SET has_photo = true WHERE id = NEW.appliance_id AND user_id = NEW.user_id;
    END IF;
    RETURN NULL;
END;
$$;

CREATE TRIGGER appliance_photos_sync_flag AFTER INSERT OR UPDATE OR DELETE ON public.appliance_photos
    FOR EACH ROW EXECUTE FUNCTION service_ping_private.sync_photo_flag();

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA service_ping_private FROM PUBLIC, anonymous, authenticated;

ALTER TABLE public.technicians ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appliances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appliance_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY technician_owner ON public.technicians FOR ALL TO authenticated
    USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY appliance_owner ON public.appliances FOR ALL TO authenticated
    USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY appliance_photo_owner ON public.appliance_photos FOR ALL TO authenticated
    USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY service_log_owner ON public.service_logs FOR ALL TO authenticated
    USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

REVOKE ALL ON public.technicians, public.appliances, public.appliance_photos, public.service_logs
    FROM PUBLIC, anonymous, authenticated;

GRANT SELECT, DELETE ON public.technicians, public.appliances, public.appliance_photos, public.service_logs
    TO authenticated;
GRANT INSERT (name, phone, specialty, visiting_fee_inr, notes),
      UPDATE (name, phone, specialty, visiting_fee_inr, notes)
    ON public.technicians TO authenticated;
GRANT INSERT (technician_id, name, category, room, brand, model, serial_number, barcode, description,
              spec_notes, purchase_date, return_window_end, main_warranty_expiry, component_warranty_label,
              component_warranty_expiry, service_interval_months, last_service_date, next_service_due, is_archived),
      UPDATE (technician_id, name, category, room, brand, model, serial_number, barcode, description,
              spec_notes, purchase_date, return_window_end, main_warranty_expiry, component_warranty_label,
              component_warranty_expiry, service_interval_months, last_service_date, next_service_due, is_archived)
    ON public.appliances TO authenticated;
GRANT INSERT (appliance_id, mime_type, data_base64), UPDATE (appliance_id, mime_type, data_base64)
    ON public.appliance_photos TO authenticated;
GRANT INSERT (appliance_id, service_date, cost_inr, notes), UPDATE (service_date, cost_inr, notes)
    ON public.service_logs TO authenticated;
