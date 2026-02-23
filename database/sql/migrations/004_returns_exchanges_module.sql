CREATE TABLE IF NOT EXISTS return_reasons (
  reason_id BIGINT PRIMARY KEY AUTO_INCREMENT,
  reason_code VARCHAR(50) NOT NULL UNIQUE,
  description VARCHAR(255) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS returns_header (
  return_id BIGINT PRIMARY KEY AUTO_INCREMENT,
  original_order_id BIGINT NOT NULL,
  customer_id BIGINT NOT NULL,
  return_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  total_refund_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  refund_status ENUM('Pending', 'Completed', 'Rejected') NOT NULL DEFAULT 'Pending',
  payment_method ENUM('Original Card', 'Store Credit', 'Cash', 'UPI', 'Bank Transfer') NOT NULL,
  notes VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_returns_header_original_order FOREIGN KEY (original_order_id) REFERENCES sales_orders(order_id),
  CONSTRAINT fk_returns_header_customer FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
  INDEX idx_returns_header_order (original_order_id),
  INDEX idx_returns_header_customer (customer_id),
  INDEX idx_returns_header_date (return_date)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS return_items (
  return_item_id BIGINT PRIMARY KEY AUTO_INCREMENT,
  return_id BIGINT NOT NULL,
  product_id BIGINT NOT NULL,
  original_order_item_id BIGINT NULL,
  quantity_returned INT NOT NULL,
  unit_price DECIMAL(12,2) NOT NULL,
  reason_id BIGINT NOT NULL,
  item_condition ENUM('Resellable', 'Damaged', 'Defective') NOT NULL,
  restock_location VARCHAR(120) NOT NULL DEFAULT 'MAIN_STORE',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_return_items_return FOREIGN KEY (return_id) REFERENCES returns_header(return_id) ON DELETE CASCADE,
  CONSTRAINT fk_return_items_product FOREIGN KEY (product_id) REFERENCES products(product_id),
  CONSTRAINT fk_return_items_reason FOREIGN KEY (reason_id) REFERENCES return_reasons(reason_id),
  CONSTRAINT fk_return_items_order_item FOREIGN KEY (original_order_item_id) REFERENCES sales_order_items(order_item_id),
  CONSTRAINT chk_return_items_qty CHECK (quantity_returned > 0),
  CONSTRAINT chk_return_items_price CHECK (unit_price >= 0),
  UNIQUE KEY uq_return_item_order_line (return_id, original_order_item_id),
  INDEX idx_return_items_product (product_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS exchanges (
  exchange_id BIGINT PRIMARY KEY AUTO_INCREMENT,
  return_id BIGINT NOT NULL,
  new_order_id BIGINT NOT NULL,
  balance_difference DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  settlement_status ENUM('Customer_Owes', 'Customer_Refund', 'Settled') NOT NULL DEFAULT 'Settled',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_exchanges_return FOREIGN KEY (return_id) REFERENCES returns_header(return_id),
  CONSTRAINT fk_exchanges_new_order FOREIGN KEY (new_order_id) REFERENCES sales_orders(order_id),
  UNIQUE KEY uq_exchange_return (return_id),
  INDEX idx_exchanges_new_order (new_order_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS inventory_log (
  log_id BIGINT PRIMARY KEY AUTO_INCREMENT,
  product_id BIGINT NOT NULL,
  return_item_id BIGINT NULL,
  quantity_change INT NOT NULL,
  movement_type ENUM('RETURN_RESTOCK', 'RETURN_DAMAGE', 'EXCHANGE_OUT', 'EXCHANGE_IN', 'ADJUSTMENT') NOT NULL,
  location VARCHAR(120) NOT NULL,
  reference_type VARCHAR(40) NOT NULL,
  reference_id BIGINT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_inventory_log_product FOREIGN KEY (product_id) REFERENCES products(product_id),
  CONSTRAINT fk_inventory_log_return_item FOREIGN KEY (return_item_id) REFERENCES return_items(return_item_id),
  INDEX idx_inventory_log_product (product_id),
  INDEX idx_inventory_log_ref (reference_type, reference_id),
  INDEX idx_inventory_log_created (created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS store_credit (
  credit_id BIGINT PRIMARY KEY AUTO_INCREMENT,
  customer_id BIGINT NOT NULL,
  return_id BIGINT NULL,
  issued_amount DECIMAL(12,2) NOT NULL,
  balance DECIMAL(12,2) NOT NULL,
  expiry_date DATE NULL,
  status ENUM('Active', 'Used', 'Expired', 'Cancelled') NOT NULL DEFAULT 'Active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_store_credit_customer FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
  CONSTRAINT fk_store_credit_return FOREIGN KEY (return_id) REFERENCES returns_header(return_id),
  CONSTRAINT chk_store_credit_amounts CHECK (issued_amount >= 0 AND balance >= 0),
  INDEX idx_store_credit_customer (customer_id),
  INDEX idx_store_credit_expiry (expiry_date)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS return_documents (
  document_id BIGINT PRIMARY KEY AUTO_INCREMENT,
  return_id BIGINT NOT NULL,
  return_item_id BIGINT NULL,
  document_type ENUM('RMA', 'SHIPPING_LABEL', 'CONDITION_PHOTO', 'CREDIT_MEMO') NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  file_url VARCHAR(1000) NOT NULL,
  mime_type VARCHAR(120) NOT NULL,
  file_size_bytes BIGINT NULL,
  uploaded_by BIGINT NULL,
  uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_return_documents_return FOREIGN KEY (return_id) REFERENCES returns_header(return_id) ON DELETE CASCADE,
  CONSTRAINT fk_return_documents_item FOREIGN KEY (return_item_id) REFERENCES return_items(return_item_id),
  INDEX idx_return_documents_return (return_id),
  INDEX idx_return_documents_type (document_type)
) ENGINE=InnoDB;

INSERT INTO return_reasons (reason_code, description)
VALUES
  ('WRONG_SIZE', 'Wrong size'),
  ('DEFECTIVE', 'Defective item'),
  ('DAMAGED_IN_TRANSIT', 'Damaged in transit'),
  ('NOT_AS_DESCRIBED', 'Not as described'),
  ('CHANGED_MIND', 'Changed mind')
ON DUPLICATE KEY UPDATE description = VALUES(description);
