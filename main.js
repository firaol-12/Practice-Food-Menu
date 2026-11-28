import { mockWithVideo } from "./libs/camera-mock.js"; 
import { CSS3DObject } from "./libs/three.js-r132/examples/jsm/renderers/CSS3DRenderer.js";
const THREE = window.MINDAR.IMAGE.THREE;
THREE.Cache.enabled = false;

document.addEventListener('DOMContentLoaded', () => {
    const landing = document.querySelector('#landing');
    const container = document.querySelector('#ar-container');
    const startBtn = document.querySelector('#start-btn');
    const freezeBtn = document.querySelector('#freeze-btn');
    const photo = document.querySelector('#photo');

    // ---------- IMAGE SLIDER ----------
    const slides = document.querySelector('#slides');
    const slideCount = slides.children.length; // number of images in #slides (7 now)
    let slideIndex = 0; // 0 = 1.png
    const showSlide = (index) => {
        // Wrap around: after the last image comes 1.png, before 1.png comes the last image.
        slideIndex = (index + slideCount) % slideCount;
        slides.style.transform = `translateX(-${slideIndex * 100}%)`;
    };
    document.querySelector('#prev-btn').addEventListener('click', () => showSlide(slideIndex - 1));
    document.querySelector('#next-btn').addEventListener('click', () => showSlide(slideIndex + 1));

    // ---------- AUDIO ----------
    // Put your sound file at ./assets/a/music.mp3 (or change the path/name here).
    const audio = new Audio('./assets/a/music.mp3');
    audio.loop = true;
    audio.preload = 'auto';

    // Browsers only allow sound after a user tap, so we "unlock" it on the button click.
    const unlockAudio = () => {
        audio.play()
            .then(() => {
                audio.pause();
                audio.currentTime = 0;
            })
            .catch((err) => console.log('Audio unlock blocked:', err));
    };

    const startAR = async () => {
        mockWithVideo('./assets/a/mock.mp4');
        // Remove the normal page completely and show the AR area.
        // The AR area must be visible before MindAR starts, because MindAR sizes the camera view from it.
        landing.remove();
        document.body.classList.add('ar-mode');
        container.classList.remove('hidden');

        // const mindarThree = new window.MINDAR.IMAGE.MindARThree({
        //     imageTargetSrc: './assets/a/monalisa.mind',
        //     container: container,
        // });
        const mindarThree = new window.MINDAR.IMAGE.MindARThree({
            imageTargetSrc: './assets/a/monalisa.mind',
            container: container,
            uiScanning: "#scanning",   // use your custom scanning overlay
            uiLoading: "no",           // optional: hides the default loading spinner
        });
        // cssScene/cssRenderer draw HTML elements in 3D.
        const { renderer, scene, cssRenderer, cssScene, camera } = mindarThree;

        // This anchor holds no 3D object now. It is only kept to know when the image is found or lost.
        const anchor = mindarThree.addAnchor(0);

        // #photo on the image. In a CSS anchor, the image width is 1000 px,
        // the center of the image is (0, 0) and +y is up.
        const cssAnchor = mindarThree.addCSSAnchor(0);
        const photoObject = new CSS3DObject(photo);
        photoObject.position.set(0, 0, 0);
        cssAnchor.group.add(photoObject);

        // Remember where #photo sits on the image, to put it back after unfreezing.
        const saved = {
            object: photoObject,
            parent: cssAnchor.group,
            position: photoObject.position.clone(),
            quaternion: photoObject.quaternion.clone(),
            scale: photoObject.scale.clone(),
        };

        let isTargetFound = false;
        let isFrozen = false;

        // Play only while the image is tracked OR the scene is frozen. Otherwise stop.
        const updateAudio = () => {
            if (isTargetFound || isFrozen) {
                if (audio.paused) {
                    audio.play().catch((err) => console.log('Audio blocked:', err));
                }
            } else {
                audio.pause();
                audio.currentTime = 0; // next time it starts from the beginning
            }
        };

        // Freeze: move #photo out of its anchor into the scene, keeping its current place
        // on screen. It stays still even if the image moves or disappears.
        const freeze = () => {
            if (!isTargetFound) return; // nothing on screen to freeze yet
            cssScene.attach(photoObject);
            isFrozen = true;
            mindarThree.ui.hideScanning();
            freezeBtn.textContent = 'Unfreeze';
            freezeBtn.classList.add('active');
            updateAudio(); // keeps playing even if the target is lost later
        };

        // Unfreeze: put #photo back on its anchor so it follows the image again.
        const unfreeze = () => {
            saved.parent.add(saved.object);
            saved.object.position.copy(saved.position);
            saved.object.quaternion.copy(saved.quaternion);
            saved.object.scale.copy(saved.scale);
            isFrozen = false;
            if (!isTargetFound) {
                mindarThree.ui.showScanning();
                photo.style.visibility = 'hidden';
            }
            freezeBtn.textContent = 'Freeze';
            freezeBtn.classList.remove('active');
            updateFreezeBtn();
            updateAudio(); // stops if the target is not visible
        };

        // The button can only freeze while the image is tracked, but can always unfreeze.
        const updateFreezeBtn = () => {
            freezeBtn.disabled = !isFrozen && !isTargetFound;
        };

        freezeBtn.addEventListener('click', () => (isFrozen ? unfreeze() : freeze()));

        // MindAR shows/hides #photo by itself while it is on the CSS anchor.
        anchor.onTargetFound = () => {
            isTargetFound = true;
            updateFreezeBtn();
            updateAudio(); // start playing
            console.log('Target found');
        };
        anchor.onTargetLost = () => {
            isTargetFound = false;
            updateFreezeBtn();
            updateAudio(); // stops, unless the scene is frozen
            // MindAR shows its scanning frame right after this callback; hide it again while frozen.
            if (isFrozen) setTimeout(() => mindarThree.ui.hideScanning(), 0);
            console.log('Target lost');
        };

        await mindarThree.start(); // asks for camera permission here

        // The camera is open now, so the freeze button can appear.
        updateFreezeBtn();
        freezeBtn.classList.remove('hidden');

        renderer.setAnimationLoop(() => {
            renderer.render(scene, camera);
            cssRenderer.render(cssScene, camera);
        });
    };

    startBtn.addEventListener('click', async () => {
        startBtn.disabled = true;
        unlockAudio(); // must run directly inside the tap
        try {
            await startAR();
        } catch (err) {
            // Camera blocked or not available: reload to show the normal page again.
            console.error(err);
            alert('Could not open the camera. Please allow camera access and try again.');
            location.reload();
        }
    });
});