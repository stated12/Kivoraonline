/** DRAFT policy text for lawyer review. Plain structure: [heading, paragraphs[]]. Nothing here is legal advice. */
export type Policy = { title: string; sections: [string, string[]][] };
const NAME = "Kivora Travel", SITE = "kivorahq.online";
export const POLICIES_TEXT: Record<string, Policy> = {
  terms: { title: "Terms of use", sections: [
    ["Who we are", [`${NAME} (${SITE}) is an online marketplace that lets travellers book stays from independent hosts. We are an intermediary: the stay itself is provided by the host, who is responsible for the property, its description and the service.`]],
    ["Booking and price", ["The total shown before payment includes room charges and taxes the host has declared. We do not add a convenience fee for guests unless a service fee is shown line by line before you pay.", "A booking is created when you start payment and is held for a short time. It is confirmed when payment succeeds and, for properties that confirm requests manually, when the host accepts. If the host declines or does not respond in time, you receive a full refund."]],
    ["Cancellation and refunds", ["Each property shows one of four cancellation policies before you pay. See the cancellation and refund policy page. Refunds go to the original payment method and normally take 5 to 7 working days after we issue them."]],
    ["Your account", ["Keep your password private. Give accurate guest details. We may suspend accounts used for fraud, abuse or false bookings."]],
    ["Reviews", ["Only guests with a paid, completed stay can post a review. We remove reviews that are abusive, unlawful or about something other than the stay."]],
    ["Partner links", ["Some pages link to partner sites such as transport or accommodation providers. Those are booked and paid on the partner's site under their terms. We may earn a commission from partners at no extra cost to you, and we label such links."]],
    ["Liability", ["We act with reasonable care but do not guarantee uninterrupted service. Our liability is limited as far as the law allows. Nothing limits rights you have under consumer protection law."]],
    ["Law and disputes", ["These terms are governed by the laws of India. Contact support first so we can try to resolve the issue. Courts at the location named in the final version of these terms have jurisdiction, subject to your statutory rights."]]] },
  privacy: { title: "Privacy policy", sections: [
    ["What we collect", ["Account details (name, email, phone), booking details (dates, guests, special requests), messages to support, and technical data such as device and approximate usage needed to keep the service secure."]],
    ["Payments", ["Payments are processed by Razorpay. We do not receive or store your card number, UPI PIN or net-banking credentials. We store payment identifiers and amounts to run refunds and accounts."]],
    ["How we use it", ["To create and manage bookings, share guest details with the host you booked, send booking and service emails, prevent fraud, meet legal duties and improve the service."]],
    ["Who sees it", ["The host receives the guest name, and the phone number once a booking is confirmed. Service providers such as hosting, email and payment processors handle data on our behalf. We do not sell personal data."]],
    ["Your rights", ["Under the Digital Personal Data Protection Act, 2023 you may ask to access, correct or erase your personal data and to withdraw consent, subject to legal retention such as tax and accounting records. Write to support from the help page."]],
    ["Retention and security", ["We keep booking and accounting records as long as the law requires and delete other data when no longer needed. Access is limited by role, admin areas require two-factor sign-in, and data is encrypted in transit."]],
    ["Children", ["The service is for adults. Bookings must be made by someone 18 or older."]],
    ["Contact", ["Use the help page to reach us. A named grievance officer and address will be added to the final version of this policy."]]] },
  cancellation: { title: "Cancellation and refund policy", sections: [
    ["The four policies", ["Flexible: free cancellation until 24 hours before check-in. Later, the first night is kept.", "Moderate: full refund until 5 days before check-in, 50% until 2 days before, then no refund.", "Strict: 50% refund until 7 days before check-in, then no refund.", "Non-refundable: no refund after booking."]],
    ["When the host cancels or declines", ["You receive a full refund, including taxes and any fee, regardless of the property's policy."]],
    ["Unconfirmed requests", ["If a property confirms requests manually and does not respond before the deadline shown on your booking, the booking expires and you are refunded in full."]],
    ["How refunds are paid", ["To the original payment method through Razorpay. Banks usually take 5 to 7 working days. If a refund fails we retry and our team follows up."]],
    ["Problems at the property", ["If the property cannot honour your booking, contact support straight away from the booking page so we can help find a solution or refund."]]] },
  cookies: { title: "Cookie policy", sections: [
    ["What we use", ["Essential cookies keep you signed in and keep the site secure. We use privacy-friendly analytics to count visits. We do not use advertising cookies."]],
    ["Partner sites", ["When you click a partner link, that site may set its own cookies, including to credit us for the referral. Their policies apply there."]],
    ["Your choices", ["You can clear or block cookies in your browser; signing in will not work without essential cookies."]]] },
  "supplier-terms": { title: "Host terms", sections: [
    ["Listing", ["Listing is free. You must own or be authorised to rent the property and provide accurate details, prices and photos you have the right to use. We review each host and property before it goes live and may remove listings that are inaccurate or unsafe."]],
    ["Commission and plans", ["We charge a commission, shown in your portal (default 6%), on the room charges of completed bookings. The optional Pro plan is a prepaid subscription for a verified badge and insights; it does not change commission. Prices are shown in the portal."]],
    ["Taxes", ["You are responsible for the taxes you charge guests and for your own registrations. Enter the correct GST rate for your rooms; ask your accountant if unsure. GST may apply to our commission as the law requires."]],
    ["Bookings and cancellations", ["Honour confirmed bookings. If you cancel a confirmed booking the guest is refunded in full and repeated cancellations can lead to suspension. Respond to request-to-book bookings before the deadline."]],
    ["Payouts", ["Guests pay us through Razorpay. After check-out we settle the amount due to you, less commission and any refunds, to your registered bank account on the settlement schedule shown in the portal."]],
    ["Content and conduct", ["No discrimination, no fake reviews, no taking guests off the platform to avoid commission on a booking made here, and no misleading availability."]],
    ["Ending", ["Either party may end the arrangement. Existing confirmed bookings must still be honoured and settled."]]] },
};
