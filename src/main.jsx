import { createRoot } from 'react-dom/client';
import Phone from './Phone.jsx';
import Tv from './Tv.jsx';
import './styles.css';

const isTv = location.pathname.replace(/\/+$/, '') === '/tv';
document.documentElement.classList.toggle('is-tv', isTv);
createRoot(document.getElementById('root')).render(isTv ? <Tv /> : <Phone />);
