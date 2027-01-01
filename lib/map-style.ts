const LAND = "#f2f0eb";
export const WATER = "#d3e3ff";
const GREEN = "#dfeadb";
const TEXT = "#55607a";
const TEXT_LIGHT = "#7f889e";
const TEXT_STRONG = "#14213d";

const color = (value: string) => [{ color: value }];
const hidden = [{ visibility: "off" }];

/**
 * Google's map in the design's colors. Its own shop and landmark labels are hidden,
 * so that search results are the only places marked on it. Later rules win over earlier ones.
 */
export const mapStyle: google.maps.MapTypeStyle[] = [
  { elementType: "geometry", stylers: color(LAND) },
  { elementType: "labels.text.fill", stylers: color(TEXT) },
  { elementType: "labels.text.stroke", stylers: color("#ffffff") },
  // Area names are large, so a lighter color keeps them behind the pointers.
  { featureType: "administrative.locality", elementType: "labels.text.fill", stylers: color(TEXT_LIGHT) },
  { featureType: "administrative.neighborhood", elementType: "labels.text.fill", stylers: color(TEXT_LIGHT) },
  { featureType: "administrative.country", elementType: "labels.text.fill", stylers: color(TEXT_STRONG) },
  { featureType: "administrative.country", elementType: "geometry.stroke", stylers: color("#b9bfcc") },
  { featureType: "landscape.man_made", elementType: "geometry.stroke", stylers: color("#d9d4ca") },
  { featureType: "poi", elementType: "labels", stylers: hidden },
  { featureType: "poi.park", elementType: "geometry", stylers: color(GREEN) },
  { featureType: "road", elementType: "geometry.fill", stylers: color("#ffffff") },
  { featureType: "road", elementType: "geometry.stroke", stylers: color("#e3dfd6") },
  { featureType: "road.arterial", elementType: "geometry.fill", stylers: color("#fff6e0") },
  { featureType: "road.highway", elementType: "geometry.fill", stylers: color("#ffefc9") },
  { featureType: "road.highway", elementType: "geometry.stroke", stylers: color("#dcd3bf") },
  { featureType: "road", elementType: "labels.icon", stylers: hidden },
  { featureType: "transit", elementType: "labels.icon", stylers: hidden },
  { featureType: "transit.line", elementType: "geometry", stylers: color("#dedbd3") },
  { featureType: "water", elementType: "geometry", stylers: color(WATER) },
];
