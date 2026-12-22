import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Hero from '../components/Hero'
import Services from '../components/Services'
import Gallery from '../components/Gallery'
import AdvanceBooking from '../components/AdvanceBooking'
import Reviews from '../components/Reviews'
import About from '../components/About'
import Contact from '../components/Contact'
import Footer from '../components/Footer'

function MainSite() {
  const { hash } = useLocation();

  useEffect(() => {
    if (!hash) return;
    const target = document.getElementById(hash.replace('#', ''));
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  }, [hash]);

  return (
    <div className="app">
      <Navbar />
      <main>
        <Hero />
        <Services />
        <Gallery />
        <AdvanceBooking />
        <Reviews />
        <About />
        <Contact />
      </main>
      <Footer />
    </div>
  )
}

export default MainSite
