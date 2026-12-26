import {createRoot} from 'react-dom/client';
import { SessionGate } from './auth/SessionGate';
import './index.css';

createRoot(document.getElementById('root')!).render(<SessionGate />);
