import React, { useRef, useEffect, useState } from 'react';

const GameCanvas = () => {
    const canvasRef = useRef(null);
    const [gameState, setGameState] = useState('START'); // START, PLAYING, GAME_OVER
    const [score, setScore] = useState(0);
    const [showRestart, setShowRestart] = useState(false);
    const [hitEffect, setHitEffect] = useState(false);
    const [swagMode, setSwagMode] = useState(false);

    // Game Constants
    const GRAVITY = 0.4;
    const JUMP = -7;
    const BASE_SPEED = 2;
    const PIPE_SPAWN_RATE = 120;
    const GAP_SIZE = 220;
    const SAFE_START_DURATION = 48; // ~0.8 Seconds (60fps)

    // Game State Mutable Refs
    const birdRef = useRef({
        x: 50,
        y: 200,
        width: 50,
        height: 60,
        velocity: 0,
        rotation: 0
    });

    const pipesRef = useRef([]);
    const frameCountRef = useRef(0);
    const animationFrameIdRef = useRef(null);
    const highscoreRef = useRef(parseInt(localStorage.getItem('bachchan-bird-highscore') || '0'));
    const speedRef = useRef(BASE_SPEED);
    const particlesRef = useRef([]);

    // Audio Refs
    const bgmRef = useRef(new Audio('/assets/bgm.mp3'));
    const hitSoundRef = useRef(new Audio('/assets/hit.mp3'));

    // Load assets
    const birdImg = useRef(new Image());
    const fireImg = useRef(new Image());

    useEffect(() => {
        birdImg.current.src = '/assets/amitabh.jpg';
        fireImg.current.src = '/assets/fire.jpg';

        bgmRef.current.loop = true;
        bgmRef.current.volume = 0.5;

        hitSoundRef.current.onended = () => {
            setShowRestart(true);
        };

        const handleResize = () => {
            if (canvasRef.current) {
                canvasRef.current.width = canvasRef.current.parentElement.clientWidth;
                canvasRef.current.height = canvasRef.current.parentElement.clientHeight;
            }
        };
        window.addEventListener('resize', handleResize);
        handleResize();

        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Game Loop
    useEffect(() => {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');

        const loop = () => {
            // Always render particles
            updateParticles(canvas);

            if (gameState !== 'PLAYING') {
                if (gameState === 'START') renderStatic(ctx, canvas);
                if (gameState === 'GAME_OVER') {
                    render(ctx, canvas);
                    // Keep rendering particles during game over for fire effect
                    renderParticles(ctx);
                } else {
                    renderParticles(ctx); // Swag particles on start screen
                }
                return;
            }

            frameCountRef.current++;
            updatePhysics(canvas);
            render(ctx, canvas);
            renderParticles(ctx);
            animationFrameIdRef.current = requestAnimationFrame(loop);
        };

        if (gameState === 'PLAYING') {
            bgmRef.current.currentTime = 0;
            bgmRef.current.play().catch(e => console.log("Audio play failed interaction required"));
            setHitEffect(false);
            loop();
        } else {
            // Continue loop for particles animation
            animationFrameIdRef.current = requestAnimationFrame(loop);
            bgmRef.current.pause();
        }

        return () => cancelAnimationFrame(animationFrameIdRef.current);
    }, [gameState, swagMode]);

    const startGame = () => {
        birdRef.current = { x: 50, y: canvasRef.current.height / 2, width: 50, height: 60, velocity: 0, rotation: 0 };
        pipesRef.current = [];
        frameCountRef.current = 0;
        speedRef.current = BASE_SPEED;
        setScore(0);
        setShowRestart(false);
        setGameState('PLAYING');
    };

    const handleJump = () => {
        // Only jump if playing and NOT in safe mode
        if (gameState === 'PLAYING') {
            if (frameCountRef.current > SAFE_START_DURATION) {
                birdRef.current.velocity = JUMP;
            }
        }
    };

    const handleInstagram = (e) => {
        e.stopPropagation();
        window.open('https://instagram.com/vaibhav_sonava', '_blank');
    };

    const handleShare = async (e) => {
        e.stopPropagation();
        const shareData = {
            title: 'Bachchan Bird',
            text: `I scored ${score} in Bachchan Bird! Can you beat me?`,
            url: 'https://bachchan-bird-game-v1.vercel.app'
        };
        try {
            if (navigator.share) {
                await navigator.share(shareData);
            } else {
                await navigator.clipboard.writeText(shareData.url);
                alert('Link copied to clipboard!');
            }
        } catch (err) {
            console.error('Share failed:', err);
        }
    };

    const handleSwag = (e) => {
        e.stopPropagation();
        setSwagMode(true);
        spawnParticles(canvasRef.current.width / 2, canvasRef.current.height / 2, 'rainbow');
        setTimeout(() => setSwagMode(false), 2000);
    };

    const spawnParticles = (x, y, type) => {
        for (let i = 0; i < 50; i++) {
            const color = type === 'fire'
                ? `hsl(${Math.random() * 40 + 10}, 100%, 50%)` // Orange/Red/Yellow
                : `hsl(${Math.random() * 360}, 100%, 50%)`; // Rainbow

            particlesRef.current.push({
                x: x,
                y: y,
                vx: (Math.random() - 0.5) * (type === 'fire' ? 20 : 15),
                vy: (Math.random() - 0.5) * (type === 'fire' ? 20 : 15),
                life: 1.0,
                color: color,
                size: type === 'fire' ? 8 : 5
            });
        }
    };

    const updateParticles = (canvas) => {
        particlesRef.current.forEach(p => {
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.2;
            p.life -= 0.02;
        });
        particlesRef.current = particlesRef.current.filter(p => p.life > 0);
    };

    const renderParticles = (ctx) => {
        particlesRef.current.forEach(p => {
            ctx.globalAlpha = p.life;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size || 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1.0;
        });
    };

    const updatePhysics = (canvas) => {
        const bird = birdRef.current;
        const pipes = pipesRef.current;

        // SAFE START LOGIC
        if (frameCountRef.current < SAFE_START_DURATION) {
            // Keep bird steady in middle
            bird.y = canvas.height / 2 + Math.sin(frameCountRef.current * 0.1) * 20; // Gentle float
            bird.velocity = 0;
            bird.rotation = 0;
        } else {
            // Normal Physics
            if (score > 5) {
                speedRef.current = BASE_SPEED + Math.floor((score - 5) / 5) * 0.5;
            }

            bird.velocity += GRAVITY;
            bird.y += bird.velocity;
            bird.rotation = Math.min(Math.PI / 4, Math.max(-Math.PI / 4, (bird.velocity * 0.1)));

            if (bird.y + bird.height >= canvas.height || bird.y < 0) {
                gameOver();
            }
        }

        // Pipe Management
        if (frameCountRef.current % PIPE_SPAWN_RATE === 0) {
            const minHeight = 50;
            const maxHeight = canvas.height - GAP_SIZE - minHeight;
            const randomHeight = Math.floor(Math.random() * (maxHeight - minHeight + 1) + minHeight);

            pipes.push({
                x: canvas.width,
                topHeight: randomHeight,
                bottomY: randomHeight + GAP_SIZE,
                passed: false
            });
        }

        pipesRef.current = pipes.filter(pipe => {
            pipe.x -= speedRef.current;

            // Only check collisions if NOT in safe start
            if (frameCountRef.current > SAFE_START_DURATION) {
                const birdHitbox = {
                    x: bird.x + 5,
                    y: bird.y + 5,
                    w: bird.width - 10,
                    h: bird.height - 10
                };

                if (
                    birdHitbox.x < pipe.x + 60 &&
                    birdHitbox.x + birdHitbox.w > pipe.x &&
                    birdHitbox.y < pipe.topHeight
                ) {
                    gameOver();
                }

                if (
                    birdHitbox.x < pipe.x + 60 &&
                    birdHitbox.x + birdHitbox.w > pipe.x &&
                    birdHitbox.y + birdHitbox.h > pipe.bottomY
                ) {
                    gameOver();
                }
            }

            if (!pipe.passed && bird.x > pipe.x + 60) {
                pipe.passed = true;
                setScore(prev => {
                    const newScore = prev + 1;
                    if (newScore > highscoreRef.current) {
                        highscoreRef.current = newScore;
                        localStorage.setItem('bachchan-bird-highscore', newScore);
                    }
                    return newScore;
                });
            }

            return pipe.x > -100;
        });
    };

    const gameOver = () => {
        // Spawn Fire Particles at Bird Location
        spawnParticles(birdRef.current.x + birdRef.current.width / 2, birdRef.current.y + birdRef.current.height / 2, 'fire');

        hitSoundRef.current.currentTime = 0;
        hitSoundRef.current.play().catch(e => { setShowRestart(true); });
        setGameState('GAME_OVER');
    };

    const render = (ctx, canvas) => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        pipesRef.current.forEach(pipe => {
            const pipeWidth = 65;
            ctx.drawImage(fireImg.current, pipe.x, 0, pipeWidth, pipe.topHeight);
            ctx.drawImage(fireImg.current, pipe.x, pipe.bottomY, pipeWidth, canvas.height - pipe.bottomY);
        });

        const bird = birdRef.current;
        ctx.save();
        ctx.translate(bird.x + bird.width / 2, bird.y + bird.height / 2);
        ctx.rotate(bird.rotation);
        ctx.drawImage(birdImg.current, -bird.width / 2, -bird.height / 2, bird.width, bird.height);
        ctx.restore();
    };

    const renderStatic = (ctx, canvas) => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    };

    return (
        <div className="game-container" onClick={handleJump}>
            <canvas ref={canvasRef} />

            {gameState === 'PLAYING' && (
                <div className="score-display">{score}</div>
            )}

            {/* Start Screen Overlay */}
            {gameState === 'START' && (
                <div className="overlay" style={{ padding: '20px', display: 'flex', flexDirection: 'column', height: '100%' }}>
                    {/* Header for Start Screen */}
                    <div style={{ width: '100%', textAlign: 'center', fontSize: '1.2rem', fontWeight: 'bold', paddingTop: '10px', color: '#fff', textShadow: '0 2px 4px rgba(0,0,0,0.5)', flexShrink: 0 }}>
                        Made by Vaibhav 😂
                    </div>

                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
                        <h1 className="title">Bachchan Bird</h1>
                        <p style={{ marginBottom: '20px', fontSize: '1.2rem' }}>Tap or Click to Jump</p>
                        <button className="btn" onClick={(e) => { e.stopPropagation(); startGame(); }}>
                            PLAY
                        </button>

                        <div style={{ marginTop: '20px', display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
                            <button className="btn" style={{ fontSize: '1rem', padding: '10px 20px', background: '#4ecdc4' }} onClick={handleShare}>
                                Share
                            </button>
                            <button className="btn" style={{ fontSize: '1rem', padding: '10px 20px', background: '#ffe66d', color: '#333' }} onClick={handleSwag}>
                                Swag
                            </button>
                            <button className="btn" style={{ fontSize: '1rem', padding: '10px 20px', background: 'linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)', color: '#fff' }} onClick={handleInstagram}>
                                Insta
                            </button>
                        </div>

                        <div style={{ marginTop: '30px', fontSize: '1rem' }}>High Score: {highscoreRef.current}</div>
                    </div>

                    {/* Fixed Footer */}
                    <div style={{ width: '100%', textAlign: 'center', fontSize: '0.9rem', opacity: 0.8, fontWeight: 'bold', paddingBottom: '10px', flexShrink: 0 }}>
                        Made by Vaibhav
                    </div>
                </div>
            )}

            {gameState === 'GAME_OVER' && (
                <div className="overlay" style={{ padding: '20px', display: 'flex', flexDirection: 'column', height: '100%' }}>
                    {/* Header for Game Over Screen */}
                    <div style={{ width: '100%', textAlign: 'center', fontSize: '1.2rem', fontWeight: 'bold', paddingTop: '10px', color: '#fff', textShadow: '0 2px 4px rgba(0,0,0,0.5)', flexShrink: 0 }}>
                        Made by Vaibhav 😂
                    </div>

                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
                        <h1 className="title" style={{ color: '#ff6b6b', marginBottom: '10px', fontSize: '2.5rem' }}>GAME OVER</h1>
                        <div className="score-display" style={{ position: 'static', marginBottom: '10px', fontSize: '3rem' }}>
                            Score: {score}
                        </div>
                        <div style={{ marginBottom: '20px' }}>Best: {highscoreRef.current}</div>

                        <div style={{ marginBottom: '20px', display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
                            <button className="btn" style={{ fontSize: '1rem', padding: '10px 20px', background: 'linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)', color: '#fff' }} onClick={handleInstagram}>
                                Follow
                            </button>
                            <button className="btn" style={{ fontSize: '1rem', padding: '10px 20px', background: '#4ecdc4' }} onClick={handleShare}>
                                Share Score
                            </button>
                        </div>

                        {showRestart ? (
                            <button className="btn" onClick={(e) => { e.stopPropagation(); startGame(); }}>
                                RESTART
                            </button>
                        ) : (
                            <div style={{ color: '#eee', fontStyle: 'italic' }}>Listen...</div>
                        )}
                    </div>

                    <div style={{ width: '100%', textAlign: 'center', fontSize: '0.9rem', opacity: 0.8, fontWeight: 'bold', paddingBottom: '10px', flexShrink: 0 }}>
                        Made by Vaibhav
                    </div>
                </div>
            )}
        </div>
    );
};

export default GameCanvas;
