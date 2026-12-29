-- Idempotent seed data for fresh MySQL databases
INSERT INTO Service_Tariffs (tariff_id, service_type, paper_size, color_mode, unit_rate, is_active)
SELECT 1, 'PRINT', 'A4', 'BW', 8.00, TRUE
WHERE NOT EXISTS (SELECT 1 FROM Service_Tariffs WHERE tariff_id = 1);

INSERT INTO Service_Tariffs (tariff_id, service_type, paper_size, color_mode, unit_rate, is_active)
SELECT 2, 'PRINT', 'A4', 'COLOR', 30.00, TRUE
WHERE NOT EXISTS (SELECT 1 FROM Service_Tariffs WHERE tariff_id = 2);

INSERT INTO Service_Tariffs (tariff_id, service_type, paper_size, color_mode, unit_rate, is_active)
SELECT 3, 'PRINT', 'A3', 'BW', 15.00, TRUE
WHERE NOT EXISTS (SELECT 1 FROM Service_Tariffs WHERE tariff_id = 3);

INSERT INTO Service_Tariffs (tariff_id, service_type, paper_size, color_mode, unit_rate, is_active)
SELECT 4, 'PRINT', 'A3', 'COLOR', 50.00, TRUE
WHERE NOT EXISTS (SELECT 1 FROM Service_Tariffs WHERE tariff_id = 4);

INSERT INTO Service_Tariffs (tariff_id, service_type, paper_size, color_mode, unit_rate, is_active)
SELECT 5, 'BINDING', 'A4', 'NA', 150.00, TRUE
WHERE NOT EXISTS (SELECT 1 FROM Service_Tariffs WHERE tariff_id = 5);

INSERT INTO Service_Tariffs (tariff_id, service_type, paper_size, color_mode, unit_rate, is_active)
SELECT 6, 'COPY', 'A4', 'BW', 5.00, TRUE
WHERE NOT EXISTS (SELECT 1 FROM Service_Tariffs WHERE tariff_id = 6);

INSERT INTO Service_Tariffs (tariff_id, service_type, paper_size, color_mode, unit_rate, is_active)
SELECT 7, 'LAMINATE', 'A4', 'NA', 50.00, TRUE
WHERE NOT EXISTS (SELECT 1 FROM Service_Tariffs WHERE tariff_id = 7);

INSERT INTO Service_Tariffs (tariff_id, service_type, paper_size, color_mode, unit_rate, is_active)
SELECT 8, 'SCAN', 'A4', 'COLOR', 20.00, TRUE
WHERE NOT EXISTS (SELECT 1 FROM Service_Tariffs WHERE tariff_id = 8);

INSERT INTO Discount_Rules (rule_id, service_type, min_quantity, discount_pct, is_active)
SELECT 1, 'PRINT', 100, 10.00, TRUE
WHERE NOT EXISTS (SELECT 1 FROM Discount_Rules WHERE rule_id = 1);

INSERT INTO Discount_Rules (rule_id, service_type, min_quantity, discount_pct, is_active)
SELECT 2, 'COPY', 100, 10.00, TRUE
WHERE NOT EXISTS (SELECT 1 FROM Discount_Rules WHERE rule_id = 2);
