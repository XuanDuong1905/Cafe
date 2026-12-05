-- Replace initial MenuItem stub with full 14-table PA03 schema
DROP TABLE IF EXISTS "MenuItem";

-- 1. roles
CREATE TABLE "roles" (
    "role_id" SMALLSERIAL NOT NULL,
    "role_code" VARCHAR(20) NOT NULL,
    "role_name" VARCHAR(100) NOT NULL,
    CONSTRAINT "roles_pkey" PRIMARY KEY ("role_id"),
    CONSTRAINT "roles_role_code_check" CHECK ("role_code" IN ('MANAGER', 'SERVER', 'BARISTA')),
    CONSTRAINT "roles_role_name_check" CHECK (length(trim("role_name")) > 0)
);
CREATE UNIQUE INDEX "roles_role_code_key" ON "roles"("role_code");

-- 2. users
CREATE TABLE "users" (
    "user_id" BIGSERIAL NOT NULL,
    "username" VARCHAR(50) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "full_name" VARCHAR(100) NOT NULL,
    "role_id" SMALLINT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "token_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "users_pkey" PRIMARY KEY ("user_id"),
    CONSTRAINT "users_username_check" CHECK (length(trim("username")) >= 3),
    CONSTRAINT "users_full_name_check" CHECK (length(trim("full_name")) > 0),
    CONSTRAINT "users_token_version_check" CHECK ("token_version" >= 1),
    CONSTRAINT "users_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("role_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "uq_users_username_ci" ON "users"(lower("username"));

-- 3. tables
CREATE TABLE "tables" (
    "table_id" BIGSERIAL NOT NULL,
    "area" VARCHAR(80) NOT NULL DEFAULT 'Mặc định',
    "table_name" VARCHAR(50) NOT NULL,
    "qr_token" VARCHAR(64) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "tables_pkey" PRIMARY KEY ("table_id"),
    CONSTRAINT "tables_area_check" CHECK (length(trim("area")) > 0),
    CONSTRAINT "tables_table_name_check" CHECK (length(trim("table_name")) > 0)
);
CREATE UNIQUE INDEX "tables_qr_token_key" ON "tables"("qr_token");
CREATE UNIQUE INDEX "tables_area_table_name_key" ON "tables"("area", "table_name");

-- 4. table_sessions
CREATE TABLE "table_sessions" (
    "session_id" BIGSERIAL NOT NULL,
    "table_id" BIGINT NOT NULL,
    "status" VARCHAR(10) NOT NULL DEFAULT 'OPEN',
    "opened_by" BIGINT NOT NULL,
    "opened_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closed_by" BIGINT,
    "closed_at" TIMESTAMPTZ(6),
    "close_reason" VARCHAR(10),
    CONSTRAINT "table_sessions_pkey" PRIMARY KEY ("session_id"),
    CONSTRAINT "table_sessions_status_check" CHECK ("status" IN ('OPEN', 'CLOSED')),
    CONSTRAINT "table_sessions_lifecycle_check" CHECK (
        ("status" = 'OPEN' AND "closed_at" IS NULL AND "closed_by" IS NULL AND "close_reason" IS NULL)
        OR ("status" = 'CLOSED' AND "closed_at" IS NOT NULL AND "closed_by" IS NOT NULL AND "close_reason" IN ('PAID', 'NO_CHARGE') AND "closed_at" >= "opened_at")
    ),
    CONSTRAINT "table_sessions_table_id_fkey" FOREIGN KEY ("table_id") REFERENCES "tables"("table_id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "table_sessions_opened_by_fkey" FOREIGN KEY ("opened_by") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "table_sessions_closed_by_fkey" FOREIGN KEY ("closed_by") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "uq_open_session_per_table" ON "table_sessions"("table_id") WHERE "status" = 'OPEN';

-- 5. session_tokens
CREATE TABLE "session_tokens" (
    "token_id" BIGSERIAL NOT NULL,
    "session_id" BIGINT NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "issued_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ(6),
    CONSTRAINT "session_tokens_pkey" PRIMARY KEY ("token_id"),
    CONSTRAINT "session_tokens_token_hash_check" CHECK (length("token_hash") = 64),
    CONSTRAINT "session_tokens_revoked_at_check" CHECK ("revoked_at" IS NULL OR "revoked_at" >= "issued_at"),
    CONSTRAINT "session_tokens_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "table_sessions"("session_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "session_tokens_token_hash_key" ON "session_tokens"("token_hash");

-- 6. categories
CREATE TABLE "categories" (
    "category_id" BIGSERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "categories_pkey" PRIMARY KEY ("category_id"),
    CONSTRAINT "categories_name_check" CHECK (length(trim("name")) > 0),
    CONSTRAINT "categories_display_order_check" CHECK ("display_order" >= 0)
);
CREATE UNIQUE INDEX "categories_name_key" ON "categories"("name");

-- 7. dishes
CREATE TABLE "dishes" (
    "dish_id" BIGSERIAL NOT NULL,
    "category_id" BIGINT NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "description" TEXT,
    "price" INTEGER NOT NULL,
    "status" VARCHAR(15) NOT NULL DEFAULT 'AVAILABLE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "dishes_pkey" PRIMARY KEY ("dish_id"),
    CONSTRAINT "dishes_name_check" CHECK (length(trim("name")) > 0),
    CONSTRAINT "dishes_price_check" CHECK ("price" > 0),
    CONSTRAINT "dishes_status_check" CHECK ("status" IN ('AVAILABLE', 'OUT_OF_STOCK', 'DISCONTINUED')),
    CONSTRAINT "dishes_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("category_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "uq_dishes_name_active" ON "dishes"(lower("name")) WHERE "status" <> 'DISCONTINUED';

-- 8. orders
CREATE TABLE "orders" (
    "order_id" BIGSERIAL NOT NULL,
    "session_id" BIGINT NOT NULL,
    "order_code" VARCHAR(30) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closed_at" TIMESTAMPTZ(6),
    CONSTRAINT "orders_pkey" PRIMARY KEY ("order_id"),
    CONSTRAINT "orders_status_check" CHECK ("status" IN ('OPEN', 'PENDING_PAYMENT', 'PAID', 'CANCELLED')),
    CONSTRAINT "orders_version_check" CHECK ("version" >= 1),
    CONSTRAINT "orders_closed_at_check" CHECK (
        (("status" IN ('PAID', 'CANCELLED')) = ("closed_at" IS NOT NULL))
        AND ("closed_at" IS NULL OR "closed_at" >= "created_at")
    ),
    CONSTRAINT "orders_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "table_sessions"("session_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "orders_session_id_key" ON "orders"("session_id");
CREATE UNIQUE INDEX "orders_order_code_key" ON "orders"("order_code");
CREATE INDEX "ix_orders_created_at" ON "orders"("created_at");
CREATE INDEX "ix_orders_closed_at" ON "orders"("closed_at") WHERE "status" = 'PAID';

-- 9. order_batches
CREATE TABLE "order_batches" (
    "batch_id" BIGSERIAL NOT NULL,
    "order_id" BIGINT NOT NULL,
    "source_type" VARCHAR(20) NOT NULL,
    "idempotency_key" VARCHAR(100) NOT NULL,
    "approved_by" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "order_batches_pkey" PRIMARY KEY ("batch_id"),
    CONSTRAINT "order_batches_source_type_check" CHECK ("source_type" IN ('APPROVED_REQUEST', 'ADD_ON')),
    CONSTRAINT "order_batches_idempotency_key_check" CHECK (length(trim("idempotency_key")) > 0),
    CONSTRAINT "order_batches_approved_by_check" CHECK (
        ("source_type" = 'APPROVED_REQUEST' AND "approved_by" IS NOT NULL)
        OR ("source_type" = 'ADD_ON' AND "approved_by" IS NULL)
    ),
    CONSTRAINT "order_batches_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("order_id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "order_batches_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "order_batches_idempotency_key_key" ON "order_batches"("idempotency_key");

-- 10. order_items
CREATE TABLE "order_items" (
    "order_item_id" BIGSERIAL NOT NULL,
    "order_id" BIGINT NOT NULL,
    "batch_id" BIGINT NOT NULL,
    "dish_id" BIGINT NOT NULL,
    "dish_name" VARCHAR(150) NOT NULL,
    "unit_price" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "note" VARCHAR(300),
    "status" VARCHAR(15) NOT NULL DEFAULT 'CONFIRMED',
    "unavailable_reason" VARCHAR(255),
    "started_by" BIGINT,
    "started_at" TIMESTAMPTZ(6),
    "ready_at" TIMESTAMPTZ(6),
    "served_by" BIGINT,
    "served_at" TIMESTAMPTZ(6),
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "order_items_pkey" PRIMARY KEY ("order_item_id"),
    CONSTRAINT "order_items_dish_name_check" CHECK (length(trim("dish_name")) > 0),
    CONSTRAINT "order_items_unit_price_check" CHECK ("unit_price" > 0),
    CONSTRAINT "order_items_quantity_check" CHECK ("quantity" > 0),
    CONSTRAINT "order_items_status_check" CHECK ("status" IN ('CONFIRMED', 'PREPARING', 'READY', 'SERVED', 'PENDING_ACTION', 'CANCELLED')),
    CONSTRAINT "order_items_unavailable_reason_check" CHECK ("status" <> 'PENDING_ACTION' OR length(trim(COALESCE("unavailable_reason", ''))) > 0),
    CONSTRAINT "order_items_served_check" CHECK ("status" <> 'SERVED' OR ("served_by" IS NOT NULL AND "served_at" IS NOT NULL)),
    CONSTRAINT "order_items_timestamps_check" CHECK (
        ("started_at" IS NULL OR "ready_at" IS NULL OR "started_at" <= "ready_at")
        AND ("ready_at" IS NULL OR "served_at" IS NULL OR "ready_at" <= "served_at")
    ),
    CONSTRAINT "order_items_version_check" CHECK ("version" >= 1),
    CONSTRAINT "order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("order_id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "order_items_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "order_batches"("batch_id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "order_items_dish_id_fkey" FOREIGN KEY ("dish_id") REFERENCES "dishes"("dish_id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "order_items_started_by_fkey" FOREIGN KEY ("started_by") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "order_items_served_by_fkey" FOREIGN KEY ("served_by") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "ix_order_items_order_status" ON "order_items"("order_id", "status");
CREATE INDEX "ix_order_items_status_created" ON "order_items"("status", "created_at");

-- 11. order_item_logs
CREATE TABLE "order_item_logs" (
    "log_id" BIGSERIAL NOT NULL,
    "order_item_id" BIGINT NOT NULL,
    "action" VARCHAR(20) NOT NULL,
    "old_quantity" INTEGER,
    "new_quantity" INTEGER,
    "old_note" VARCHAR(300),
    "new_note" VARCHAR(300),
    "reason" VARCHAR(255),
    "actor_type" VARCHAR(10) NOT NULL,
    "actor_user_id" BIGINT,
    "actor_token_id" BIGINT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "order_item_logs_pkey" PRIMARY KEY ("log_id"),
    CONSTRAINT "order_item_logs_action_check" CHECK ("action" IN ('UPDATE_QUANTITY', 'UPDATE_NOTE', 'CANCEL', 'MARK_UNAVAILABLE', 'CONFIRM_CANCEL')),
    CONSTRAINT "order_item_logs_old_qty_check" CHECK ("old_quantity" IS NULL OR "old_quantity" > 0),
    CONSTRAINT "order_item_logs_new_qty_check" CHECK ("new_quantity" IS NULL OR "new_quantity" > 0),
    CONSTRAINT "order_item_logs_reason_check" CHECK ("action" IN ('UPDATE_QUANTITY', 'UPDATE_NOTE') OR length(trim(COALESCE("reason", ''))) > 0),
    CONSTRAINT "order_item_logs_actor_type_check" CHECK ("actor_type" IN ('CUSTOMER', 'STAFF')),
    CONSTRAINT "order_item_logs_actor_check" CHECK (
        ("actor_type" = 'STAFF' AND "actor_user_id" IS NOT NULL AND "actor_token_id" IS NULL)
        OR ("actor_type" = 'CUSTOMER' AND "actor_token_id" IS NOT NULL AND "actor_user_id" IS NULL)
    ),
    CONSTRAINT "order_item_logs_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "order_items"("order_item_id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "order_item_logs_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "order_item_logs_actor_token_id_fkey" FOREIGN KEY ("actor_token_id") REFERENCES "session_tokens"("token_id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- 12. invoices
CREATE TABLE "invoices" (
    "invoice_id" BIGSERIAL NOT NULL,
    "invoice_code" VARCHAR(30) NOT NULL,
    "order_id" BIGINT NOT NULL,
    "invoice_type" VARCHAR(10) NOT NULL,
    "total_amount" INTEGER NOT NULL,
    "status" VARCHAR(10) NOT NULL DEFAULT 'WAITING',
    "created_by" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "voided_by" BIGINT,
    "voided_at" TIMESTAMPTZ(6),
    "void_reason" VARCHAR(255),
    CONSTRAINT "invoices_pkey" PRIMARY KEY ("invoice_id"),
    CONSTRAINT "invoices_invoice_type_check" CHECK ("invoice_type" IN ('FULL', 'SPLIT')),
    CONSTRAINT "invoices_total_amount_check" CHECK ("total_amount" > 0),
    CONSTRAINT "invoices_status_check" CHECK ("status" IN ('WAITING', 'COLLECTED', 'VOID')),
    CONSTRAINT "invoices_void_check" CHECK (
        (("status" = 'VOID') = ("voided_by" IS NOT NULL AND "voided_at" IS NOT NULL))
        AND ("voided_at" IS NULL OR "voided_at" >= "created_at")
    ),
    CONSTRAINT "invoices_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("order_id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "invoices_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "invoices_voided_by_fkey" FOREIGN KEY ("voided_by") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "invoices_invoice_code_key" ON "invoices"("invoice_code");
CREATE UNIQUE INDEX "uq_waiting_invoice_per_order" ON "invoices"("order_id") WHERE "status" = 'WAITING';

-- 13. invoice_items
CREATE TABLE "invoice_items" (
    "invoice_item_id" BIGSERIAL NOT NULL,
    "invoice_id" BIGINT NOT NULL,
    "order_item_id" BIGINT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unit_price" INTEGER NOT NULL,
    "line_amount" INTEGER NOT NULL,
    CONSTRAINT "invoice_items_pkey" PRIMARY KEY ("invoice_item_id"),
    CONSTRAINT "invoice_items_quantity_check" CHECK ("quantity" > 0),
    CONSTRAINT "invoice_items_unit_price_check" CHECK ("unit_price" > 0),
    CONSTRAINT "invoice_items_line_amount_check" CHECK ("line_amount" = "quantity" * "unit_price"),
    CONSTRAINT "invoice_items_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("invoice_id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "invoice_items_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "order_items"("order_item_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "invoice_items_invoice_id_order_item_id_key" ON "invoice_items"("invoice_id", "order_item_id");
CREATE INDEX "ix_invoice_items_order_item" ON "invoice_items"("order_item_id");

-- 14. payments
CREATE TABLE "payments" (
    "payment_id" BIGSERIAL NOT NULL,
    "invoice_id" BIGINT NOT NULL,
    "idempotency_key" VARCHAR(100) NOT NULL,
    "amount" INTEGER NOT NULL,
    "method" VARCHAR(15) NOT NULL,
    "collected_by" BIGINT NOT NULL,
    "paid_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "payments_pkey" PRIMARY KEY ("payment_id"),
    CONSTRAINT "payments_idempotency_key_check" CHECK (length(trim("idempotency_key")) > 0),
    CONSTRAINT "payments_amount_check" CHECK ("amount" > 0),
    CONSTRAINT "payments_method_check" CHECK ("method" IN ('CASH', 'BANK_TRANSFER')),
    CONSTRAINT "payments_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("invoice_id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "payments_collected_by_fkey" FOREIGN KEY ("collected_by") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "payments_invoice_id_key" ON "payments"("invoice_id");
CREATE UNIQUE INDEX "payments_idempotency_key_key" ON "payments"("idempotency_key");
CREATE INDEX "ix_payments_paid_at" ON "payments"("paid_at");
