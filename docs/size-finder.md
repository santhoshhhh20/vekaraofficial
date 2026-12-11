# Size Finder

The Size Finder compares a customer's body measurements against every active brand chart for a category. The chart's `measurement_type` is either `body` or `garment`; the migration defaults existing charts to `garment`. Garment values are converted to estimated body targets by subtracting fit ease before scoring.

`lib/sizing/config.ts` contains the fit ease, measurement weights, tolerances, supported ranges, between-size error gap, and confidence-band thresholds. Ease values are starting estimates only. Tune them with measured garment data by brand, category, and fit before relying on recommendations for production inventory.

The match error is the weighted average of each supplied measurement's absolute difference divided by its tolerance. Optional dimensions without a value or chart value are left out and the remaining weights are normalized. A near tie chooses the larger chart row for regular or relaxed fit and the smaller row for slim fit. Confidence uses both the best error and the margin over the next row; the config controls High, Medium, and Low bands.

Authenticated submissions save the measurements and fit preference to the caller's own `size_profiles` row. Anonymous visitors can use the finder without persistence. Product suggestions require an active product and an active variant with available stock in the recommended size. Price filters use integer paise internally; inch values are display conversions from stored centimeters.

The recommendation endpoint is rate-limited to 20 requests per five minutes per client IP, using the shared table-based limiter. Unit tests cover fit types, exact and boundary matches, missing optional values, between-size choices, confidence, unit conversion, and invalid ranges.
