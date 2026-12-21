import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import MainSite from './pages/MainSite'
import AdminDashboard from './pages/AdminDashboard'
import SuperAdmin from './pages/SuperAdmin'

function App() {
  return (
    <Router>
      <Routes>
        {/* Main Public Website */}
        <Route path="/" element={<MainSite />} />
        
        {/* Admin Dashboard (Hidden Route) */}
        <Route path="/admin" element={<AdminDashboard />} />

        {/* Owner-Only Super Admin (Add Images & Videos Only) */}
        <Route path="/super-admin" element={<SuperAdmin />} />
        <Route path="/superadmin" element={<SuperAdmin />} />
      </Routes>
    </Router>
  )
}

export default App
