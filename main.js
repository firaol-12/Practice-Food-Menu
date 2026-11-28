import { loadGLTF } from "./libs/loader.js";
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

    const startAR = async () => {
        mockWithVideo('./assets/mock.mp4');
        // Remove the normal page completely and show the AR area.
        // The AR area must be visible before MindAR starts, because MindAR sizes the camera view from it.
        landing.remove();
        document.body.classList.add('ar-mode');
        container.classList.remove('hidden');

        const mindarThree = new window.MINDAR.IMAGE.MindARThree({
            imageTargetSrc: './assets/monalisa.mind',
            container: container,
        });
        // scene/renderer draw the 3D box; cssScene/cssRenderer draw HTML elements in 3D.
        const { renderer, scene, cssRenderer, cssScene, camera } = mindarThree;

        const light = new THREE.HemisphereLight(0xffffff, 0xbbbbff, 1);
        scene.add(light);

        // 3D box on the image
        // const anchor = mindarThree.addAnchor(0);
        // const gltf = await loadGLTF('./assets/box.glb');
        // const model = gltf.scene;
        // model.scale.set(0.4, 0.4, 0.4); // about half the image width
        // model.position.set(0, -0.6, 0); // lower part of the image
        // anchor.group.add(model);

        // #photo on the same image. In a CSS anchor, the image width is 1000 px,
        // the center of the image is (0, 0) and +y is up.
        const cssAnchor = mindarThree.addCSSAnchor(0);
        const photoObject = new CSS3DObject(photo);
        photoObject.position.set(0, 380, 0); // upper part of the image, above the box
        cssAnchor.group.add(photoObject);

        // Remember where both sit on the image, to put them back after unfreezing.
        const saved = [
            { object: model, parent: anchor.group },
            { object: photoObject, parent: cssAnchor.group },
        ].map((s) => ({
            ...s,
            position: s.object.position.clone(),
            quaternion: s.object.quaternion.clone(),
            scale: s.object.scale.clone(),
        }));

        let isTargetFound = false;
        let isFrozen = false;

        // Freeze: move the box and #photo out of their anchors into their scenes, keeping
        // their current place on screen. They stay still even if the image moves or disappears.
        const freeze = () => {
            if (!isTargetFound) return; // nothing on screen to freeze yet
            scene.attach(model);
            cssScene.attach(photoObject);
            isFrozen = true;
            mindarThree.ui.hideScanning();
            freezeBtn.textContent = 'Unfreeze';
            freezeBtn.classList.add('active');
        };

        // Unfreeze: put them back on their anchors so they follow the image again.
        const unfreeze = () => {
            saved.forEach((s) => {
                s.parent.add(s.object);
                s.object.position.copy(s.position);
                s.object.quaternion.copy(s.quaternion);
                s.object.scale.copy(s.scale);
            });
            isFrozen = false;
            if (!isTargetFound) {
                mindarThree.ui.showScanning();
                photo.style.visibility = 'hidden';
            }
            freezeBtn.textContent = 'Freeze';
            freezeBtn.classList.remove('active');
            updateFreezeBtn();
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
            console.log('Target found');
        };
        anchor.onTargetLost = () => {
            isTargetFound = false;
            updateFreezeBtn();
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
