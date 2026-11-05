# Kitolune supplied artwork

The owner supplied `kitolune_light_final.png` and `kitolune_dark_final.png` on 2026-11-05. These originals are preserved unchanged.

`logo-light.svg` and `logo-dark.svg` contain traced vector paths, including the original lettering. `mark-light.svg` and `mark-dark.svg` contain only the crescent, four tiles and sparkle. They contain no embedded PNG, font, script or external references.

Conversion was local: Pillow decoded the originals; opaque pixels were assigned to the supplied ink/periwinkle/purple palette, a 1.5px Gaussian mask smoothed raster edge noise, and MIT-licensed VTracer 0.6.15 traced spline paths (binary mode, 12px speckle filter, 5px segment threshold, 2 decimal precision). The symbol crop is the left 625 by 522 pixels. This is a smoothed trace rather than an editable typeface.

`../icons/icon.svg` combines the two symbol variants with a browser color-scheme media query. PNG fallbacks (32, 180, 192 and 512px) and `../favicon.ico` (16/32/48px) were rendered locally from the light symbol. These generated assets are committed; no tracing tool is needed for normal builds. No artwork was uploaded to an external service.
