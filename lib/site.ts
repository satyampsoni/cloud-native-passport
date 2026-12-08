/** Public source repository; linked from the app so people can contribute. */
export const REPO_URL = "https://github.com/satyampsoni/cloud-native-passport";
/** Where attendees and organisers can leave feedback or report problems. */
export const FEEDBACK_URL = `${REPO_URL}/issues`;

/** Production address, used in the QR code printed on each passport. Override with NEXT_PUBLIC_SITE_URL. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://cloud-native-passport.vercel.app").replace(/\/+$/, "");
