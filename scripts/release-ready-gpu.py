#!/usr/bin/env python3
"""Expose the host's NVIDIA rendering driver to the private test container."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys


LIBRARY_PREFIXES = (
    'libEGL_nvidia', 'libGLX_nvidia', 'libGLESv1_CM_nvidia',
    'libGLESv2_nvidia', 'libnvidia-gl', 'libnvidia-egl', 'libnvidia-tls',
    'libnvidia-gpucomp', 'libnvidia-allocator', 'libnvidia-present',
)


def gpu_arguments(mode):
    if mode not in ('auto', 'hardware', 'software'):
        raise ValueError('RELEASE_READY_GPU must be auto, hardware or software')
    if mode == 'software':
        return []
    egl = Path('/usr/share/glvnd/egl_vendor.d/10_nvidia.json')
    vulkan = Path('/usr/share/vulkan/icd.d/nvidia_icd.json')
    if not all(path.exists() for path in (Path('/dev/nvidia0'), egl, vulkan)):
        if mode == 'hardware':
            raise RuntimeError('The host NVIDIA rendering device and driver manifests are required')
        return []

    # Bind driver files read-only, separately from the pinned userspace image.
    # Include SONAMEs and resolved names because the driver loads both forms.
    ldconfig = shutil.which('ldconfig') or '/sbin/ldconfig'
    listing = subprocess.check_output([ldconfig, '-p'], text=True)
    folders = set()
    for line in listing.splitlines():
        if ' => ' in line:
            candidate = Path(line.split(' => ', 1)[1].strip())
            if candidate.name.startswith(LIBRARY_PREFIXES):
                folders.add(candidate.parent)
    libraries = {}
    for folder in sorted(folders):
        for path in sorted(folder.iterdir()):
            if path.name.startswith(LIBRARY_PREFIXES) and path.is_file():
                libraries.setdefault(path.name, path.resolve(strict=True))
    for manifest in (egl, vulkan):
        name = Path(json.loads(manifest.read_text())['ICD']['library_path']).name
        if name not in libraries:
            raise RuntimeError('The rendering driver is missing ' + name)

    arguments = ['--group-add=keep-groups']
    devices = sorted(path for path in Path('/dev').iterdir() if path.name.startswith('nvidia'))
    render = Path('/dev/dri/renderD128')
    if render.exists():
        devices.append(render)
    for device in devices:
        arguments.extend(['--device', str(device)])
    for name, source in sorted(libraries.items()):
        arguments.extend(['-v', str(source) + ':/opt/nvidia/' + name + ':ro'])
    for manifest in (egl, vulkan):
        arguments.extend(['-v', str(manifest) + ':/opt/nvidia/' + manifest.name + ':ro'])
    environment = {
        'LD_LIBRARY_PATH': '/opt/nvidia',
        '__EGL_VENDOR_LIBRARY_FILENAMES': '/opt/nvidia/' + egl.name,
        'VK_DRIVER_FILES': '/opt/nvidia/' + vulkan.name,
        'VK_ICD_FILENAMES': '/opt/nvidia/' + vulkan.name,
        '__GLX_VENDOR_LIBRARY_NAME': 'nvidia',
        'WEB_SMOKE_REQUIRE_HARDWARE_GPU': '1',
        'WEB_SMOKE_CHROMIUM_ARGS': os.environ.get('WEB_SMOKE_CHROMIUM_ARGS',
            '--use-angle=vulkan --enable-features=Vulkan --disable-vulkan-surface --ozone-platform=headless'),
    }
    for name, value in environment.items():
        arguments.extend(['-e', name + '=' + value])
    print('release-ready: using host NVIDIA rendering in the private container', flush=True)
    return arguments


def main():
    command = sys.argv[1:]
    if len(command) < 2 or Path(command[0]).name != 'podman' or command[1] != 'run':
        raise ValueError('Expected a podman run command')
    arguments = gpu_arguments(os.environ.get('RELEASE_READY_GPU', 'software'))
    os.execvp(command[0], command[:2] + arguments + command[2:])


if __name__ == '__main__':
    main()
