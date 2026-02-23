# Returns & Exchanges Module (Relational Design)

This document defines the updated relational model for returns and exchanges.

## 1. Core Tables

### `returns_header`
Links each return to the original order and customer.

- `return_id` (PK)
- `original_order_id` (FK -> `sales_orders.order_id`)
- `customer_id` (FK -> `customers.customer_id`)
- `return_date`
- `total_refund_amount`
- `refund_status` (`Pending`, `Completed`, `Rejected`)
- `payment_method` (`Original Card`, `Store Credit`, `Cash`, `UPI`, `Bank Transfer`)
- `notes`
- `created_at`, `updated_at`

### `return_items`
Stores item-level return lines.

- `return_item_id` (PK)
- `return_id` (FK -> `returns_header.return_id`)
- `product_id` (FK -> `products.product_id`)
- `original_order_item_id` (FK -> `sales_order_items.order_item_id`)
- `quantity_returned`
- `unit_price` (purchase-time price)
- `reason_id` (FK -> `return_reasons.reason_id`)
- `item_condition` (`Resellable`, `Damaged`, `Defective`)
- `restock_location`
- `created_at`

Fraud-control: return is tied to original order + order-line via `original_order_id` and `original_order_item_id`.

## 2. Exchange Table

### `exchanges`
Represents return + replacement sale in one flow.

- `exchange_id` (PK)
- `return_id` (FK -> `returns_header.return_id`, unique)
- `new_order_id` (FK -> `sales_orders.order_id`)
- `balance_difference` (positive = customer owes, negative = refund due)
- `settlement_status` (`Customer_Owes`, `Customer_Refund`, `Settled`)
- `created_at`

## 3. Supporting Tables

### `return_reasons`
Master table for reason codes.

- `reason_id` (PK)
- `reason_code` (unique)
- `description`
- `is_active`
- `created_at`

### `inventory_log`
Inventory movement audit trail.

- `log_id` (PK)
- `product_id` (FK -> `products.product_id`)
- `return_item_id` (FK -> `return_items.return_item_id`, nullable)
- `quantity_change`
- `movement_type` (`RETURN_RESTOCK`, `RETURN_DAMAGE`, `EXCHANGE_OUT`, `EXCHANGE_IN`, `ADJUSTMENT`)
- `location`
- `reference_type`, `reference_id`
- `created_at`

### `store_credit`
Store-credit refund ledger.

- `credit_id` (PK)
- `customer_id` (FK -> `customers.customer_id`)
- `return_id` (FK -> `returns_header.return_id`, nullable)
- `issued_amount`
- `balance`
- `expiry_date`
- `status` (`Active`, `Used`, `Expired`, `Cancelled`)
- `created_at`, `updated_at`

## 4. Required Files / Documents

### `return_documents`
Tracks digital documents generated/uploaded for returns.

- `document_id` (PK)
- `return_id` (FK -> `returns_header.return_id`)
- `return_item_id` (FK -> `return_items.return_item_id`, nullable)
- `document_type` (`RMA`, `SHIPPING_LABEL`, `CONDITION_PHOTO`, `CREDIT_MEMO`)
- `file_name`
- `file_url`
- `mime_type`
- `file_size_bytes`
- `uploaded_by`
- `uploaded_at`

## Migration

Implemented in:

- `database/sql/migrations/004_returns_exchanges_module.sql`
