USE `kniznica_db`;

CREATE TABLE IF NOT EXISTS `pouzivatelia` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `meno` VARCHAR(100) NOT NULL,
  `email` VARCHAR(150) NOT NULL,
  `heslo_hash` VARCHAR(255) NOT NULL,
  `vytvoreny` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_pouzivatelia_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
