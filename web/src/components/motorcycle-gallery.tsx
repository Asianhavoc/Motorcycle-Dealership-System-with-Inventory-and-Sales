"use client";

import { useState } from "react";
import type { MotorcycleImage } from "@/lib/motorcycles";

type MotorcycleGalleryProps = {
  images: MotorcycleImage[];
  motorcycleName: string;
  badge: string;
  isSample: boolean;
};

export default function MotorcycleGallery({
  images,
  motorcycleName,
  badge,
  isSample,
}: MotorcycleGalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const selectedImage = images[selectedIndex] ?? images[0];

  if (!selectedImage) return null;

  return (
    <div className="detail-gallery" role="group" aria-label={`Gallery for ${motorcycleName}`}>
      <div
        className="detail-gallery-main"
        role="img"
        aria-label={selectedImage.alt || motorcycleName}
        style={{ backgroundImage: `url("${selectedImage.url}")` }}
      >
        <span className="bike-badge">{badge}</span>
        <span className="detail-photo-caption">
          {isSample ? "FIELDWORK MOTORS · SAMPLE LISTING" : "FIELDWORK MOTORS · AVAILABLE INVENTORY"}
        </span>
      </div>
      {images.length > 1 && (
        <div className="detail-gallery-thumbs" role="group" aria-label="Motorcycle image thumbnails">
          {images.map((image, index) => (
            <button
              key={`${image.url}-${index}`}
              className={`detail-thumbnail ${index === selectedIndex ? "active" : ""}`}
              type="button"
              aria-label={`Show image ${index + 1} of ${images.length}: ${image.caption ?? image.alt}`}
              aria-pressed={index === selectedIndex}
              title={image.caption ?? image.alt}
              style={{ backgroundImage: `url("${image.url}")` }}
              onClick={() => setSelectedIndex(index)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
