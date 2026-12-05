import React from 'react'
import { createRoot } from 'react-dom/client'
import { ReaderGate } from '../src/components/ReaderGate'
import { sendReaderAccess, verifyReaderOtp } from '../src/lib/fiammaApi'
import '../src/index.css'
createRoot(document.getElementById('root')!).render(<React.StrictMode><ReaderGate title="Test book" onSendLink={(email, token) => sendReaderAccess(email, 'test-book', 'magic_link', token)} onVerifyOtp={verifyReaderOtp} /></React.StrictMode>)
