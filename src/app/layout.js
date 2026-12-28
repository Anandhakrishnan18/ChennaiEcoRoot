import "./globals.css";

export const metadata = {
  title: "Chennai Eco Roots",
  description: "Intelligent Travel and Route Planning for Chennai",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
