import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { HomeScreen } from './screens/Home';
import { CameraScreen } from './screens/Camera';
import { ConfirmScreen } from './screens/Confirm';
import { LoadingScreen } from './screens/Loading';
import { ResultScreen } from './screens/Result';
import { ErrorScreen } from './screens/Error';
import { SettingsScreen } from './screens/Settings';
import { AboutScreen } from './screens/About';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomeScreen />} />
        <Route path="/scan" element={<CameraScreen />} />
        <Route path="/scan/confirm" element={<ConfirmScreen />} />
        <Route path="/scan/analyzing" element={<LoadingScreen />} />
        <Route path="/scan/result/:id" element={<ResultScreen />} />
        <Route path="/error/:kind" element={<ErrorScreen />} />
        <Route path="/settings" element={<SettingsScreen />} />
        <Route path="/about" element={<AboutScreen />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
