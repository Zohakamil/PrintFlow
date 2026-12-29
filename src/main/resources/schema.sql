-- PrintFlow TPS / Stationery Sync MySQL schema
-- Matches JPA entities exactly with ddl-auto=validate

CREATE TABLE IF NOT EXISTS Service_Tariffs (
    tariff_id INT AUTO_INCREMENT PRIMARY KEY,
    service_type VARCHAR(10) NOT NULL,
    paper_size VARCHAR(5) NOT NULL,
    color_mode VARCHAR(5) NOT NULL,
    unit_rate DECIMAL(8,2) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS Discount_Rules (
    rule_id INT AUTO_INCREMENT PRIMARY KEY,
    service_type VARCHAR(10) NOT NULL,
    min_quantity INT NOT NULL,
    discount_pct DECIMAL(5,2) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS Sales_Orders (
    order_id INT AUTO_INCREMENT PRIMARY KEY,
    order_timestamp DATETIME(6) NOT NULL,
    total_amount DECIMAL(10,2) NOT NULL,
    payment_mode VARCHAR(10) NOT NULL,
    status VARCHAR(10) NOT NULL
);

CREATE TABLE IF NOT EXISTS Order_Items (
    item_id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    tariff_id INT NOT NULL,
    quantity INT NOT NULL,
    unit_rate DECIMAL(8,2) NOT NULL,
    discount_pct DECIMAL(5,2) NOT NULL,
    subtotal DECIMAL(10,2) NOT NULL,
    CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES Sales_Orders(order_id),
    CONSTRAINT fk_order_items_tariff FOREIGN KEY (tariff_id) REFERENCES Service_Tariffs(tariff_id)
);
