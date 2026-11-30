import StartGame from './game/main';

document.addEventListener('DOMContentLoaded', () => {

    // Đợi font pixel VT323 (tối đa 1.5s, phòng khi offline) để chữ trong canvas không vẽ bằng font dự phòng
    const timeout = new Promise(resolve => setTimeout(resolve, 1500));
    Promise.race([document.fonts.load('20px VT323'), timeout]).finally(() => StartGame('game-container'));

});