import { Toaster } from "react-hot-toast";
import HeroNav from "../components/HomePage/publicnav";
import Footer from "../components/HomePage/publicfooter";
import ContactForm from "../components/Contact/ContactForm";

function Contact() {
  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden bg-[#0D0D0D]">
      {/* Subtle RedBus dark background */}
      <div className="pointer-events-none select-none absolute inset-0 z-0 overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-[500px] bg-gradient-to-b from-[#E2231A]/10 to-transparent flex-shrink-0" />
        <div className="absolute bottom-0 left-0 w-full h-64 bg-gradient-to-t from-[#0D0D0D]/80 to-transparent flex-shrink-0" />
      </div>
      <Toaster position="top-center" />
      {/* Navbar */}
      <div className="absolute top-0 left-0 w-full z-50">
        <HeroNav />
      </div>

      {/* Contact Form Section (reusable) */}
      <section className="flex-1 flex items-center justify-center">
        <ContactForm />
      </section>

      {/* Footer */}
      <div className="mt-auto">
        <Footer />
      </div>
    </div>
  );
}

export default Contact;
