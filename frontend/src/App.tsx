import React from 'react';
import { LanguageProvider } from './context/LanguageContext';
import { AuthProvider } from './context/AuthContext';
import { FarmProvider, useFarm } from './context/FarmContext';
import { Navigation } from './components/Navigation';
import { AccountModal } from './components/AccountModal';
import { ToastViewport } from './components/UiPrimitives';
import { HomeWorld } from './features/home/HomeWorld';
import { FarmWorld } from './features/farm/FarmWorld';
import { SimulationWorld } from './features/simulation/SimulationWorld';
import { MentorWorld } from './features/mentor/MentorWorld';
import { PassportWorld } from './features/passport/PassportWorld';

function AppShell() {
  const { route } = useFarm();

  return (
    <div className="min-h-screen bg-[#F5F8F3] text-[#102F36]">
      <Navigation />
      <main>
        {/* Keeping Simulation & Mentor mounted when visited or rendered cleanly preserves progress & chat */}
        {route === 'home' && <HomeWorld />}
        {route === 'farm' && <FarmWorld />}
        <div className={route === 'simulation' ? 'block' : 'hidden'}>
          <SimulationWorld isActive={route === 'simulation'} />
        </div>
        <div className={route === 'mentor' ? 'block' : 'hidden'}>
          <MentorWorld isActive={route === 'mentor'} />
        </div>
        {route === 'passport' && <PassportWorld />}
      </main>
      <AccountModal />
      <ToastViewport />
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <FarmProvider>
          <AppShell />
        </FarmProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}
