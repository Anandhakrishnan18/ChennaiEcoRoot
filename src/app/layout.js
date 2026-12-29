import "./globals.css";

export const metadata = {
  title: "Chennai Eco Roots | Intelligent Travel & Route Planning",
  description:
    "Explore Chennai and travel smarter with intelligent route planning, MTC bus discovery, traffic insights, and local shortcuts.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F7FAF8] text-[#1C2922] antialiased">
        {children}
      </body>
    </html>
  );
}
