// Vercel function: GET /api/reviews returns the shop's 5-star reviews from Google's Places API.
// Google sends at most 5 reviews (its "most relevant"), so this returns between 0 and 5.
// Needs the GOOGLE_MAPS_API_KEY environment variable in Vercel. Without it, or if Google
// refuses the request, the list is empty and the site shows only the reviews in reviews.js.
// Google's terms don't allow storing reviews, hence no-store.
const PLACE_ID = "ChIJjf2xayNZwokR2y5xE7sfSGM"; // LEDO - The Art Of The Barber

async function fetchReviews(key) {
  const response = await fetch("https://places.googleapis.com/v1/places/" + PLACE_ID + "?languageCode=en", {
    headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": "reviews" },
    signal: AbortSignal.timeout(5000)
  });
  if (!response.ok) throw new Error("Places API " + response.status + ": " + (await response.text()).slice(0, 300));
  const place = await response.json();
  return (place.reviews || [])
    .filter((r) => r.rating === 5 && (r.originalText || r.text) && r.authorAttribution)
    .map((r) => ({
      name: r.authorAttribution.displayName,
      profile: r.authorAttribution.uri,
      photo: r.authorAttribution.photoUri,
      rating: r.rating,
      date: r.relativePublishTimeDescription,
      text: (r.originalText || r.text).text,
      link: r.googleMapsUri,
      report: r.flagContentUri
    }));
}

module.exports = async function handler(req, res) {
  let reviews = [];
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) {
    console.error("GOOGLE_MAPS_API_KEY is not set");
  } else {
    try {
      reviews = await fetchReviews(key);
    } catch (error) {
      console.error(error.message);
    }
  }
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.statusCode = 200;
  res.end(JSON.stringify({ reviews }));
};
