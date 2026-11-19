import { motion, useMotionValue, useTransform, animate, AnimatePresence } from "framer-motion";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Calendar, FileText, MessageSquare, ArrowRight, ShieldCheck, Clock,
  Users, Star, ChevronDown, TrendingUp, Activity, ExternalLink,
} from "lucide-react";;

function CountUp({ from, to, duration = 2, suffix = "" }) {
  const count = useMotionValue(from);
  const rounded = useTransform(count, (latest) => Math.floor(latest) + suffix);
  useEffect(() => {
    const controls = animate(count, to, { duration, ease: "easeOut" });
    return controls.stop;
  }, [count, to, duration]);
  return <motion.span>{rounded}</motion.span>;
}

function FaqItem({ question, answer, isOpen, onClick }) {
  return (
    <div className="border-b border-gray-200">
      <button
        onClick={onClick}
        className="w-full flex justify-between items-center gap-3 py-4 text-left font-semibold text-gray-800 hover:text-primary transition"
        aria-expanded={isOpen}
      >
        <span className="text-base md:text-lg">{question}</span>
        <ChevronDown
          className={`w-5 h-5 shrink-0 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
        />
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="content"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <p className="pb-4 text-gray-600 text-sm md:text-base">{answer}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function Homepage() {
  const navigate = useNavigate();
  const [openFaqIndex, setOpenFaqIndex] = useState(null);

  const goToLogin = () => navigate("/login");
  const scrollTo = (id) =>
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  const faqs = [
    { q: "Is HealthQuest secure?", a: "Yes, we are HIPAA compliant and use industry-standard encryption." },
    { q: "Can I access my records anytime?", a: "Absolutely — your records are available 24/7 from any device." },
    { q: "How do I message my doctor?", a: "Simply log in and use our secure messaging feature to connect instantly." },
    { q: "What if I need to reschedule?", a: "You can cancel or reschedule any appointment directly from your dashboard." },
  ];

  // Anonymized testimonials — role-based, no identifiable names (HIPAA-aligned)
  const testimonials = [
    { name: "Verified Patient", role: "St. George's", text: "Booking appointments has never been easier. The platform is intuitive and fast!", stars: 5 },
    { name: "Cardiologist", role: "Grand Anse", text: "I love how I can access patient records securely and respond to messages on the go.", stars: 5 },
    { name: "Verified Patient", role: "St. Andrew", text: "Finally a healthcare app that respects my time. No more phone tag!", stars: 5 },
    { name: "Family Physician", role: "St. David", text: "The EMR integration is seamless. My practice's efficiency has improved dramatically.", stars: 5 },
    { name: "Verified Patient", role: "Carriacou", text: "I can see my lab results as soon as they're ready. Even from the sister isles!", stars: 4 },
    { name: "Clinic Administrator", role: "St. Patrick", text: "Managing appointments and approvals is a breeze. Highly recommended.", stars: 5 },
  ];

  return (
    <div className="bg-white min-h-screen flex flex-col overflow-x-hidden relative">
      {/* Animated background blobs */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-20 left-10 w-72 h-72 bg-primary/10 rounded-full blur-3xl animate-float" />
        <div className="absolute bottom-20 right-10 w-96 h-96 bg-secondary/10 rounded-full blur-3xl animate-float-slow" />
        <div className="absolute top-1/3 right-1/4 w-64 h-64 bg-blue-200/20 rounded-full blur-2xl animate-pulse-slow" />
        <div className="absolute bottom-1/3 left-1/3 w-48 h-48 bg-primary/10 rounded-full blur-2xl animate-float" />
      </div>

      {/* Navbar */}
      <nav className="bg-[#0A2D5E] text-white sticky top-0 z-50 shadow-lg relative z-10">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-3 md:py-4 flex justify-between items-center gap-2 md:gap-4">
          {/* Logo — never shrinks */}
          <button
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="flex items-center gap-2 md:gap-3 shrink-0"
            aria-label="Back to top"
          >
            <img
              src="/Logo_Fill.png"
              alt="HealthQuest Logo"
              className="h-8 sm:h-10 md:h-12 w-auto shrink-0"
            />
            <span className="hidden sm:inline text-base md:text-lg lg:text-xl xl:text-2xl font-extrabold tracking-wide whitespace-nowrap">
              HealthQuest
            </span>
          </button>

          {/* Right side — nav links + CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2 md:gap-3 lg:gap-4 shrink-0">
            <button
              onClick={() => scrollTo("features")}
              className="hidden lg:block hover:text-blue-200 transition-colors text-sm xl:text-base whitespace-nowrap"
            >
              Features
            </button>
            <button
              onClick={() => scrollTo("how-it-works")}
              className="hidden lg:block hover:text-blue-200 transition-colors text-sm xl:text-base whitespace-nowrap"
            >
              How it works
            </button>
            <button
              onClick={() => scrollTo("faq")}
              className="hidden lg:block hover:text-blue-200 transition-colors text-sm xl:text-base whitespace-nowrap"
            >
              FAQ
            </button>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={goToLogin}
              className="hidden sm:block text-white hover:text-blue-200 transition-colors font-bold text-xs md:text-sm lg:text-base whitespace-nowrap px-1 sm:px-2"
            >
              Log In
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={goToLogin}
              className="bg-white text-[#0A2D5E] px-3 sm:px-4 md:px-5 lg:px-6 py-1.5 md:py-2 rounded-full font-bold shadow-md hover:bg-gray-100 transition-colors text-xs sm:text-sm md:text-base whitespace-nowrap"
            >
              Get Started
            </motion.button>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative min-h-[32rem] flex items-center overflow-hidden bg-gradient-to-r from-blue-100 via-blue-300 to-secondary">
        <div className="absolute inset-0 bg-gradient-to-r from-white/20 to-transparent animate-gradient bg-[length:200%_200%]"></div>

        {/* Doctor image — hidden on narrow screens, faded on left edge */}
        <div className="absolute bottom-0 right-0 w-[40%] max-w-lg pointer-events-none hidden lg:block">
          <img
            src="/doctor.png"
            alt="Doctor"
            className="w-full h-auto object-contain opacity-80"
            style={{
              WebkitMaskImage: "linear-gradient(to right, transparent 0%, black 30%, black 100%)",
              maskImage: "linear-gradient(to right, transparent 0%, black 30%, black 100%)",
            }}
          />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-6 sm:px-8 py-16 lg:pr-[35%] w-full">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="max-w-3xl"
          >
            <img src="/Logo_Fill.png" alt="HealthQuest Logo" className="h-16 sm:h-20 md:h-24 lg:h-28 w-auto mb-6 animate-float" />
            <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold text-secondary mb-4 leading-tight">
              Your Health, <br />Reimagined
            </h1>
            <p className="text-base sm:text-lg md:text-xl text-gray-700 mb-3 max-w-2xl">
              Seamless appointments, secure records, and direct messaging — built for Grenada's healthcare.
            </p>
            <div className="inline-flex items-center gap-2 bg-white/60 backdrop-blur-sm border border-secondary/20 rounded-full px-3 py-1 mb-6 text-xs sm:text-sm text-secondary font-medium">
              <span className="text-base">🇬🇩</span>
              <span>Proudly serving all 7 parishes</span>
            </div>
            <div className="flex flex-wrap items-center gap-4 sm:gap-6">
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={goToLogin}
                className="bg-primary text-white px-5 sm:px-6 py-2.5 sm:py-3 rounded-full font-bold shadow-lg hover:shadow-xl transition inline-flex items-center gap-2 text-sm sm:text-base"
              >
                Get Started <ArrowRight size={18} />
              </motion.button>
              <button
                onClick={() => scrollTo("how-it-works")}
                className="text-gray-700 hover:text-primary font-medium transition-colors underline-offset-4 hover:underline text-sm sm:text-base"
              >
                Learn more →
              </button>
            </div>
            <div className="mt-8 pt-5 border-t border-gray-300/30">
              <p className="text-xs sm:text-sm uppercase tracking-wide text-gray-500 mb-3">Trusted across Grenada by</p>
              <div className="flex flex-wrap gap-x-4 sm:gap-x-6 gap-y-2 sm:gap-y-3 items-center opacity-85">
                <span className="text-gray-700 font-semibold text-sm sm:text-base">🏥 Public Health Centres</span>
                <span className="text-gray-700 font-semibold text-sm sm:text-base">🏥 Private Clinics</span>
                <span className="text-gray-700 font-semibold text-sm sm:text-base">🏥 Specialist Practices</span>
                <span className="text-gray-700 font-semibold text-sm sm:text-base">🏥 Community Pharmacies</span>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      <div className="h-2 w-full bg-gradient-to-r from-transparent via-primary/30 to-transparent my-4"></div>

      {/* How It Works */}
      <section id="how-it-works" className="py-16 max-w-7xl mx-auto px-6 sm:px-8 scroll-mt-24 w-full">
        <div className="text-center mb-12">
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-secondary">How It Works</h2>
          <p className="text-gray-500 text-base sm:text-lg mt-3">Simple steps to better healthcare</p>
        </div>
        <div className="grid md:grid-cols-3 gap-6 md:gap-8">
          {[
            { step: "1", title: "Create Account", desc: "Sign up as a patient or provider in minutes using your clinic's invite code.", icon: Users },
            { step: "2", title: "Book & Manage", desc: "Schedule appointments with real-time availability across all 7 parishes.", icon: Calendar },
            { step: "3", title: "Connect & Share", desc: "Message your doctor and share records securely from any device.", icon: MessageSquare },
          ].map((item) => (
            <motion.div
              key={item.step}
              whileHover={{ y: -8 }}
              className="bg-white rounded-2xl shadow-lg p-6 text-center border border-gray-100"
            >
              <div className="w-14 h-14 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-4 text-primary text-xl font-bold">
                {item.step}
              </div>
              <item.icon className="w-8 h-8 text-primary mx-auto mb-3" />
              <h3 className="font-bold text-lg md:text-xl mb-2">{item.title}</h3>
              <p className="text-gray-600 text-sm md:text-base">{item.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-16 bg-gray-50 scroll-mt-24">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 w-full">
          <div className="text-center mb-10">
            <h2 className="text-3xl sm:text-4xl font-bold text-secondary">Everything you need</h2>
            <p className="text-gray-500 text-base sm:text-lg mt-3">Modern, secure, and patient-first.</p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-5">
            {[
              { icon: Calendar, title: "Smart Scheduling", desc: "Real-time availability, no phone tag." },
              { icon: FileText, title: "Secure Records", desc: "Access your EMRs/EHRs anytime." },
              { icon: MessageSquare, title: "Direct Messaging", desc: "Chat securely with your doctor." },
              { icon: ShieldCheck, title: "HIPAA Compliance", desc: "Your privacy guaranteed." },
              { icon: Clock, title: "24/7 Access", desc: "Healthcare at your fingertips." },
              { icon: Users, title: "Community Support", desc: "Connect with others." },
            ].map(({ icon: Icon, title, desc }) => (
              <motion.div
                key={title}
                whileHover={{ y: -5, scale: 1.02 }}
                className="bg-white rounded-xl shadow-md p-4 sm:p-5 hover:shadow-xl transition-all border border-gray-100"
              >
                <Icon className="w-8 h-8 md:w-10 md:h-10 text-primary mx-auto mb-2 md:mb-3" />
                <h3 className="font-bold text-sm md:text-base mb-1 text-center">{title}</h3>
                <p className="text-gray-600 text-xs text-center">{desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Stats — realistic pilot-stage numbers */}
      <section className="py-16 text-center bg-white">
        <h2 className="text-3xl sm:text-4xl font-bold text-secondary mb-2 px-6">Built for Grenada's Healthcare</h2>
        <p className="text-gray-500 text-base sm:text-lg mb-10">From St. George's to Carriacou</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-8 max-w-6xl mx-auto px-6">
          <div>
            <p className="text-3xl sm:text-4xl font-bold text-primary"><CountUp from={0} to={7} duration={2} /></p>
            <p className="text-gray-600 text-sm sm:text-base mt-1">Parishes covered</p>
          </div>
          <div>
            <p className="text-3xl sm:text-4xl font-bold text-primary"><CountUp from={0} to={500} duration={2.5} suffix="+" /></p>
            <p className="text-gray-600 text-sm sm:text-base mt-1">Appointments booked</p>
          </div>
          <div>
            <p className="text-3xl sm:text-4xl font-bold text-primary"><CountUp from={0} to={30} duration={2.5} suffix="+" /></p>
            <p className="text-gray-600 text-sm sm:text-base mt-1">Doctors onboard</p>
          </div>
          <div>
            <p className="text-3xl sm:text-4xl font-bold text-primary"><CountUp from={0} to={94} duration={2.5} suffix="%" /></p>
            <p className="text-gray-600 text-sm sm:text-base mt-1">Patient satisfaction</p>
          </div>
        </div>
      </section>

      {/* Testimonials — anonymized */}
      <section className="py-16 bg-gray-50">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 w-full">
          <h2 className="text-3xl sm:text-4xl font-bold text-center text-secondary mb-3">What People Say</h2>
          <p className="text-center text-gray-500 text-sm mb-10 max-w-xl mx-auto px-4">
            Verified reviews, anonymized to protect patient and provider privacy.
          </p>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {testimonials.map((t, i) => (
              <motion.div key={i} whileHover={{ y: -4 }} className="bg-white rounded-xl shadow-md p-5 border-l-4 border-primary">
                <div className="flex gap-1 text-yellow-400 mb-2">
                  {[...Array(5)].map((_, s) => (
                    <Star key={s} size={16} fill={s < t.stars ? "currentColor" : "none"} />
                  ))}
                </div>
                <p className="text-gray-700 italic text-sm md:text-base">"{t.text}"</p>
                <footer className="mt-3">
                  <p className="font-semibold text-sm md:text-base text-secondary">{t.name}</p>
                  <p className="text-xs md:text-sm text-gray-500">{t.role}</p>
                </footer>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

            {/* Health Tips */}
      <section className="py-16 bg-gradient-to-tr from-blue-50 via-white to-blue-50">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 w-full">
          <div className="mb-8">
            <h2 className="text-2xl sm:text-3xl font-bold text-secondary">Health Tips & News</h2>
            <p className="text-gray-500 text-sm sm:text-base mt-1">
              Curated resources from trusted public-health organizations.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                title: "Dengue Prevention at Home",
                desc: "Simple steps to eliminate mosquito breeding sites during rainy season.",
                icon: ShieldCheck,
                url: "https://www.paho.org/en/topics/dengue",
              },
              {
                title: "Hurricane Season Health Prep",
                desc: "Medication, first-aid, and hydration checklist for the Atlantic season.",
                icon: Activity,
                url: "https://www.cdc.gov/disasters/hurricanes/index.html",
              },
              {
                title: "Managing Diabetes in the Tropics",
                desc: "Heat, hydration, and blood sugar — what every patient should know.",
                icon: TrendingUp,
                url: "https://www.who.int/news-room/fact-sheets/detail/diabetes",
              },
            ].map((item) => (
              <a
                key={item.title}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group bg-white rounded-xl shadow-md p-5 border border-gray-100 hover:border-primary/40 hover:shadow-lg transition-all block"
              >
                <div className="flex items-start justify-between mb-3">
                  <item.icon className="w-8 h-8 text-primary" />
                  <ExternalLink className="w-4 h-4 text-gray-300 group-hover:text-primary transition-colors" />
                </div>
                <h3 className="font-bold text-base md:text-lg mb-1 group-hover:text-primary transition-colors">
                  {item.title}
                </h3>
                <p className="text-gray-600 text-sm mb-3">{item.desc}</p>
                <span className="text-xs font-medium text-primary flex items-center gap-1">
                  Read on {new URL(item.url).hostname.replace("www.", "")}
                  <ArrowRight className="w-3 h-3" />
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Banner */}
      <section className="relative overflow-hidden bg-gradient-to-r from-primary to-secondary py-16 text-center text-white">
        <div className="absolute inset-0 bg-gradient-to-r from-white/10 to-transparent animate-gradient bg-[length:200%_200%]"></div>
        <div className="relative z-10 px-6">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-4">Join HealthQuest Today</h2>
          <p className="text-base sm:text-lg mb-6 max-w-xl mx-auto">Experience modern healthcare with secure access and seamless communication.</p>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={goToLogin}
            className="bg-white text-secondary px-6 py-3 rounded-full font-bold shadow-lg hover:bg-gray-100 transition inline-flex items-center gap-2 text-sm sm:text-base"
          >
            Get Started <ArrowRight size={20} />
          </motion.button>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-16 max-w-4xl mx-auto px-6 sm:px-8 scroll-mt-24 w-full">
        <h2 className="text-3xl sm:text-4xl font-bold text-center text-secondary mb-10">Frequently Asked Questions</h2>
        <div className="space-y-3">
          {faqs.map((faq, idx) => (
            <FaqItem
              key={idx}
              question={faq.q}
              answer={faq.a}
              isOpen={openFaqIndex === idx}
              onClick={() => setOpenFaqIndex(openFaqIndex === idx ? null : idx)}
            />
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-gray-300 py-12">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8 w-full">
          <div>
            <img src="/Logo_Fill.png" alt="HealthQuest" className="h-10 w-auto mb-3" />
            <p className="text-sm sm:text-base">Secure healthcare platform.</p>
            <p className="text-sm text-gray-400 mt-2 flex items-center gap-1.5">
              <span>🇬🇩</span> St. George's, Grenada
            </p>
          </div>
          <div>
            <h4 className="font-semibold text-white text-base sm:text-lg mb-3">Product</h4>
            <ul className="space-y-2 text-sm sm:text-base">
              <li><button onClick={() => scrollTo("features")} className="hover:text-white">Features</button></li>
              <li><button onClick={() => scrollTo("how-it-works")} className="hover:text-white">How it works</button></li>
              <li><button onClick={() => scrollTo("faq")} className="hover:text-white">FAQ</button></li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-white text-base sm:text-lg mb-3">Account</h4>
            <ul className="space-y-2 text-sm sm:text-base">
              <li><button onClick={goToLogin} className="hover:text-white">Log in</button></li>
              <li><button onClick={goToLogin} className="hover:text-white">Sign up</button></li>
              <li><button onClick={goToLogin} className="hover:text-white">Get started</button></li>
            </ul>
          </div>
                    <div>
            <h4 className="font-semibold text-white text-base sm:text-lg mb-3">Support</h4>
            <ul className="space-y-2 text-sm sm:text-base">
              <li>
                <button
                  onClick={() => scrollTo("faq")}
                  className="hover:text-white transition-colors"
                >
                  Help Center
                </button>
              </li>
              <li>
                <a
                  href="mailto:hello@healthquest.gd"
                  className="hover:text-white transition-colors"
                >
                  Contact Us
                </a>
              </li>
              <li>
                <a
                  href="https://www.hhs.gov/hipaa/index.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors inline-flex items-center gap-1"
                >
                  HIPAA Info
                  <ExternalLink className="w-3 h-3" />
                </a>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-gray-800 mt-8 pt-6 text-center text-sm sm:text-base text-gray-500 px-6">
          © 2026 HealthQuest – All rights reserved.
        </div>
      </footer>
    </div>
  );
}