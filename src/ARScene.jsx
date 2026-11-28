import { Suspense, useMemo } from 'react'
import { createPortal, useLoader } from '@react-three/fiber'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { Box3, Vector3 } from 'three'

function setupLoader(loader) {
  const draco = new DRACOLoader()
  draco.setDecoderPath('/draco/') // local decoder from the project's draco folder
  draco.setDecoderConfig({ type: 'js' })
  loader.setDRACOLoader(draco)
}

/** Scales the GLB to `size` (1 = target image width) and stands it on the image. */
function Model({ url, size = 0.6 }) {
  const gltf = useLoader(GLTFLoader, url, setupLoader)

  const { scale, offset } = useMemo(() => {
    const box = new Box3().setFromObject(gltf.scene)
    const dim = box.getSize(new Vector3())
    const c = box.getCenter(new Vector3())
    const s = size / Math.max(dim.x, dim.y, dim.z)
    return { scale: s, offset: new Vector3(-c.x, -box.min.y, -c.z).multiplyScalar(s) }
  }, [gltf, size])

  return (
    // MindAR's image plane is XY with +Z toward the viewer, so map the model's +Y up onto +Z.
    <group rotation={[Math.PI / 2, 0, 0]}>
      <group position={offset}>
        <primitive object={gltf.scene} scale={scale} />
      </group>
    </group>
  )
}

export default function ARScene({ anchorGroup, modelUrl }) {
  // The portal puts this content inside MindAR's anchor group.
  return createPortal(
    <>
      <hemisphereLight args={[0xffffff, 0xbbbbff, 1]} />
      <directionalLight position={[1, 1, 1]} intensity={0.5} />
      <Suspense fallback={null}>
        <Model url={modelUrl} />
      </Suspense>
    </>,
    anchorGroup,
  )
}
