USE `kniznica_db`;

CREATE TABLE IF NOT EXISTS `vypozicky` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `pouzivatel_id` INT NOT NULL,
  `kniha_id` INT NOT NULL,
  `datum_vypozicky` DATE NOT NULL,
  `vratena` BOOLEAN NOT NULL DEFAULT FALSE,
  `poznamka` VARCHAR(200) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE `knihy`
  ADD COLUMN IF NOT EXISTS `pocet_kusov` INT NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS `kategoria` VARCHAR(50) NOT NULL DEFAULT 'Beletria';

ALTER TABLE `vypozicky`
  ADD COLUMN IF NOT EXISTS `poznamka` VARCHAR(200) DEFAULT NULL;

UPDATE `knihy`
SET `kategoria` = 'Fantasy', `pocet_kusov` = 4
WHERE `nazov` LIKE '%Hobit%';

UPDATE `knihy`
SET `kategoria` = 'Sci-Fi', `pocet_kusov` = 2
WHERE `nazov` LIKE '%1984%' OR `nazov` LIKE '%Duna%';

INSERT INTO `vypozicky` (`pouzivatel_id`, `kniha_id`, `datum_vypozicky`, `vratena`, `poznamka`)
SELECT 1, 1, '2026-11-10', FALSE, 'Predlzena vypozicka'
WHERE NOT EXISTS (
  SELECT 1 FROM `vypozicky`
  WHERE `pouzivatel_id` = 1 AND `kniha_id` = 1
    AND `datum_vypozicky` = '2026-11-10' AND `vratena` = FALSE
    AND `poznamka` = 'Predlzena vypozicka'
);

INSERT INTO `vypozicky` (`pouzivatel_id`, `kniha_id`, `datum_vypozicky`, `vratena`, `poznamka`)
SELECT 1, 2, '2026-11-15', TRUE, NULL
WHERE NOT EXISTS (
  SELECT 1 FROM `vypozicky`
  WHERE `pouzivatel_id` = 1 AND `kniha_id` = 2
    AND `datum_vypozicky` = '2026-11-15' AND `vratena` = TRUE
    AND `poznamka` IS NULL
);

INSERT INTO `vypozicky` (`pouzivatel_id`, `kniha_id`, `datum_vypozicky`, `vratena`, `poznamka`)
SELECT 1, 3, '2026-11-22', FALSE, 'Poskodeny obal'
WHERE NOT EXISTS (
  SELECT 1 FROM `vypozicky`
  WHERE `pouzivatel_id` = 1 AND `kniha_id` = 3
    AND `datum_vypozicky` = '2026-11-22' AND `vratena` = FALSE
    AND `poznamka` = 'Poskodeny obal'
);
