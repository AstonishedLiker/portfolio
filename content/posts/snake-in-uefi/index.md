+++
title = "Snake in... UEFI?"
iconEmoji = "🐍"
description = "Writing a game that runs before any operating system exists sounds complicated, obscure, and wildly impractical. So why would anyone bother? A deep dive into UEFI development with EDK II, from the boot process and toolchain setup to debugging with LLDB, graphics with GOP, and a fully playable Snake game on real hardware."
date = "2026-02-08T23:53:21.000+01:00"
lastmod = "2026-03-22T01:58:58.000+01:00"
toc = true
tags = ["edk2", "uefi", "firmware"]
aliases = [
  "/posts/part-1-snake-in-uefi/",
  "/posts/part-2-snake-in-uefi/",
  "/posts/part-3-snake-in-uefi/"
]
+++

_Seems crazy, right? Writing a game that runs **before any operating system exists** sounds complicated, obscure, and wildly impractical.  
So why would anyone bother?_

It turns out there are actually good reasons to do exactly that, and it's far less magical (and far more interesting) than it sounds.

In this article, I'll go over the basics of UEFI and the [EDK II](https://github.com/tianocore/edk2) toolchain (a must-have for UEFI development), and document the very real pain of setting up [LLDB](https://lldb.llvm.org/) to debug [QEMU](https://www.qemu.org/) at the firmware level.

## Why?!

To the uninitiated, programming in at the firmware level is complex, especially in the context of UEFI: no [floating point arithmetic](https://en.wikipedia.org/wiki/Floating-point_arithmetic), silent [undefined behavior](https://en.wikipedia.org/wiki/Undefined_behavior).

### A bit of background information

According to [Verified Market Reports](https://www.verifiedmarketreports.com/product/bios-basic-input-output-system-market/),
> _"UEFI (Unified Extensible Firmware Interface) held the largest share at 65%, while Metal EFI accounted for 35%."_
> 
> "Metal EFI" here means Legacy BIOS

As it turns out, UEFI is the standard for virtually all modern PCs, laptops, and as of recently Android devices, [which starting from Android 16, should include Google's Generic Bootloader (GBL), which implements UEFI protocols](https://source.android.com/docs/core/architecture/bootloader/generic-bootloader).

Essentially, the wide-spread adoption of UEFI results from standarization, _arguably_ improved security, and the need to overcome BIOS limitations in modern computing environments, driving more features and improvements, like faster boot times, cross-platform compatibility, and easier OS development.

### The outcome

Knowing your way around UEFI is a must-have to understand how billions of devices work at the firmware nowadays.

The idea to make a simple game like Snake _now makes sense_: learning to develop in an intrinsically hostile ever-growing environment, starting with the basics!

## What's UEFI, technically speaking?

Before we dive into anything programming-related, we must first understand the standard we're working with.

### An UEFI-compliant device's boot flow

> ![Diagram of the PI (platform initialization) boot phases](pi-boot-flow-diagram.png)
> _Source: https://igor-blue.github.io/2021/02/04/secure-boot.html_

Here's essentially what happens when you power a UEFI-compliant device on:

- After the circuitry is initialized, and, if on an Intel system, Intel ME's BootGuard verified the **IBB** (also known as **Initial Boot Block**, which contains the firmware code responsible for initializing the system), the CPU will eventually jump to the **SEC (Security) phase**.
    - This phase verifies the **PEI (Pre-EFI Execution Environment)** before handing it over control.
- The **PEI (Pre-EFI Execution Environment)** will bring up the DRAM (as, up to that point, the firmware used the CPU's **C**ache **A**s **R**am, also known as **CAR**), and then will discover the available hardware on the platform to perform some early initialization on said hardware.
    - Findings in this phase are transferred via **HOBs (Hand-Off Blocks)** that are transmitted to the next phase, the **DXE (Driver Execution Environment) Phase**.
- Afterwards, the **DXE (Driver Execution Environment) phase**, implemented as [`DxeMain` in EDK II](https://github.com/tianocore/edk2/blob/master/MdeModulePkg/Core/Dxe/DxeMain/DxeMain.c), will invoke the DXE dispatcher, the latter sweeping all the DXE drivers until they all execute **exactly once** (well, almost, continue reading!).
    - Those sweeps happen because DXE drivers may depend on protocols that haven't been initialized yet, requiring the DXE drivers that implement said protocols to run first.
    - **A DXE driver may never load if its dependencies are never satisfied!**
- Last but not least, the next phase is called the **BDS (Boot Device Selection) phase**, implemented as [`BdsDxe` in EDK II](https://github.com/tianocore/edk2/blob/f0542ae07d5e5e4d311bf8ae33bf26b4b1acf9f4/MdeModulePkg/Universal/BdsDxe/BdsEntry.c), is responsible for booting a storage medium, or into another DXE driver (like so-called "BIOS Setup Menus"), after DXE phase is over.

## That's great, but what about Snake?

Right, Snake. All UEFI phases up to BDS are, [under normal circumstances](https://www.binarly.io/logofail), controlled by the **IBV** (**Independent Bios Vendor**, eg. [AMI](https://www.ami.com/), [Insyde](https://www.insyde.com/)), the silicon vendor with [the CPU microcode](https://en.wikipedia.org/wiki/Microcode) (eg. [AMD](https://www.amd.com/), [Intel](https://www.intel.com/)), the latter included by the **IBV**, and the **OEM** (**Original Equipement Manufacturer** (eg. [Acer](http://acer.com/), [Gigabyte](https://www.gigabyte.com/)).

That lets us with only one possible way of running Snake in UEFI: making a **UEFI application**.

There are almost no API-level differences between a **UEFI application** (known as `UEFI_APPLICATION` in EDK II) and a **DXE driver** (known as `UEFI_DRIVER` in EDK II). The only notable differences are:
- DXE drivers loads before BDS
- They may utilize Depex (and therefore have explicit protocol dependencies)
- They are stored on the SPI (NOR) chip

In essence, they have the same capabilities (both can install protocols, write to NVRAM, etc).

## Getting hands-on with EDK II

Now that we laid out the basics, we're finally ready for practice!

You may have noticed that I've (not so) subtly mentioned [EDK II](https://github.com/tianocore/edk2), an essential toolchain for UEFI development. However alternatives exist, such as [gnu-efi](https://wiki.osdev.org/GNU-EFI).

I chose EDK II because it's more mature and quite literally _drops you_ into the UEFI ecosystem, with ready-to-use helper functions that fall outside the specification, like [`TranslateBmpToGopBlt`](https://github.com/tianocore/edk2/blob/master/MdeModulePkg/Library/BaseBmpSupportLib/BmpSupportLib.c#L80).

Using an alternative like **gnu-efi** would likely require implementing many of these manually.

In essence, we're buying time and simplicity by using EDK II, which one of the most important reasons that makes most IBVs base their firmware solutions on it.

### Setting up the EDK2 tree

Setting up TianoCore's EDK2 is pretty trivial, thanks to [its concise setup instructions](https://github.com/tianocore/edk2?tab=readme-ov-file#submodules). It's as simple as cloning the repository and initializing its submodules!

```bash
git clone https://github.com/tianocore/edk2
cd edk2
git submodule update --init
```

![A screenshot of a complete EDK II tree in VSCodium](./edk2-final-tree.png)

I also like to use a VSCode extension made by Intel called [EDK2Code](https://github.com/intel/Edk2Code). It has many great features, like "Go-To" support for references in `.inf` and `.dsc` files, and the ability to **automatically configure clangd**.

## Creating our platform folder

With EDK II set up, the next step is to define our own platform. In EDK II terminology, a platform represents the full build description of what we want to produce, even if that result is something as small as a single UEFI application.

We start by creating a new package directory, which will host all files related to our Snake project.

Inside this package, we place a `.dsc` file: this file acts as the entry point for the EDK II build system and describes how the platform is built, which modules are included, and which libraries and configuration values apply globally.

Below is the complete DSC file for our Snake platform, and we'll go through each section and explain what it does.

### `.dsc` Sections

#### `[Defines]` Section

```ini
[Defines]
  PLATFORM_NAME                  = SnakePlatform
  PLATFORM_GUID                  = 811F95EC-492F-45A5-9309-81B0DD5D4D82
  PLATFORM_VERSION               = 1.0
  DSC_SPECIFICATION              = 0x00010005
  OUTPUT_DIRECTORY               = Build/SnakePkg
  SUPPORTED_ARCHITECTURES        = X64|IA32
  BUILD_TARGETS                  = DEBUG|RELEASE
  SKUID_IDENTIFIER               = DEFAULT
```

The `[Defines]` section contains high level information about the platform: it gives the platform a name and a GUID (`PLATFORM_GUID`), declares which CPU architectures are supported (here, `X64` and `IA32` architectures), and specifies which build targets are allowed (`DEBUG` and `RELEASE`).

The output directory controls where build artifacts are generated. These values are primarily consumed by the EDK II build system rather than by firmware code itself.

#### `[LibraryClasses]` Section

<details>
  <summary>Click to expand</summary>

  ```ini
  [LibraryClasses]
    UefiApplicationEntryPoint|MdePkg/Library/UefiApplicationEntryPoint/UefiApplicationEntryPoint.inf
    UefiLib|MdePkg/Library/UefiLib/UefiLib.inf
    ...
    inf
  !if $(TARGET) == DEBUG
    DebugLib|MdePkg/Library/UefiDebugLibConOut/UefiDebugLibConOut.inf
    DebugPrintErrorLevelLib|MdePkg/Library/BaseDebugPrintErrorLevelLib/BaseDebugPrintErrorLevelLib.inf
  !else
    DebugLib|MdePkg/Library/BaseDebugLibNull/BaseDebugLibNull.inf
  !endif
    ...
  ```
</details>

The `[LibraryClasses]` section defines how abstract library classes are resolved into concrete implementations.

When a module depends on a library class, the DSC decides which implementation is linked.

Conditional directives (like `!if $(TARGET) == DEBUG`) allow different libraries to be selected depending on the build target. In this case, debug builds use console based debug output, while release builds link against "`Null`" implementations (like `BaseDebugLibNull`) that remove debugging code entirely.

#### `[Components]` Section

```ini
[Components]
  SnakePkg/Snake/Snake.inf
```

The `[Components]` section lists the modules that are part of the platform. Each entry refers to an `.inf` file that describes a single module: only modules listed here are built and included!

#### `[PcdsFixedAtBuild]` Section

```ini
[PcdsFixedAtBuild]
!if $(TARGET) == DEBUG
  gEfiMdePkgTokenSpaceGuid.PcdDebugPropertyMask|0xFF
!endif
```

The `[PcdsFixedAtBuild]` section defines platform configuration values that are fixed at build time. These values are compiled directly into the binaries; here we enable all debug properties for debug builds.

### You mentioned `Snake.inf` though!

That's true, and now that we have our platform file ready, we need to tell EDK II about the Snake game itself. This is where `Snake.inf` comes in. The INF file is like the personal ID card for our module. It says who we are, what we do, what we need, and where to start running.

### `.inf` Sections

#### `[Defines]` Section

```ini
[Defines]
  INF_VERSION                     = 1.25
  BASE_NAME                       = Snake
  FILE_GUID                       = 125FBE2E-8095-484D-BB6F-465262530D87
  MODULE_TYPE                     = UEFI_APPLICATION
  VERSION_STRING                  = 1.0
  ENTRY_POINT                     = UefiMain
  UEFI_HII_RESOURCE_SECTION       = TRUE # VERY IMPORTANT
```

Pretty much the same use case as [earlier](#defines-section). `INF_VERSION` tells the build system which format we are using. `BASE_NAME` is the name that will appear in build outputs. `FILE_GUID` is the unique fingerprint for this module. `MODULE_TYPE` says we are a UEFI application (and not a [`UEFI_DRIVER`](#thats-great-but-what-about-snake)!). `VERSION_STRING` is for humans. `ENTRY_POINT` tells the firmware where to jump in, and `UEFI_HII_RESOURCE_SECTION` ensures our images and UI resources get packaged correctly!

#### `[Sources]` Section

```ini
[Sources]
  Assets/Logo.bmp
  Assets/Logo.idf
  Snake.c
  ...
```

The `[Sources]` section lists all the files that make up our game. This includes C source files, headers, and the graphics assets. EDK II will compile or package everything here into the final module.

#### `[Packages]` Section

```ini
[Packages]
  MdePkg/MdePkg.dec
  MdeModulePkg/MdeModulePkg.dec
```

The `[Packages]` section points to `.dec` files that provide shared protocols, libraries, and constants. See `.dec` files as ready-to-go toolboxes for UEFI engineers to use in code, without having to redefine every GUIDs or constants themselves.

#### `[Protocols]` Section

```ini
[Protocols]
  gEfiGraphicsOutputProtocolGuid      ## CONSUMES # For graphics
  gEfiHiiPackageListProtocolGuid      ## CONSUMES # For retrieving the HII resources section
  gEfiLoadedImageProtocolGuid         ## CONSUMES
  gEfiHiiDatabaseProtocolGuid         ## CONSUMES ## PRODUCES # To add the Tianocore image
  gEfiHiiImageProtocolGuid            ## CONSUMES # To get the Tianocore image
```

The `[Protocols]` section is a list of software interfaces that are uniquely identified by a GUID, which can be published by one module and consumed by other modules at runtime.

We consume protocols to use graphics and HII services, and we produce protocols when we provide a resource, like our logo, for use to use.

#### `[LibraryClasses]` Section

```ini
[LibraryClasses]
  UefiApplicationEntryPoint
  UefiLib
  DebugLib
  UefiBootServicesTableLib
  UefiRuntimeServicesTableLib
  MemoryAllocationLib
  BaseMemoryLib
```

Remember [when we defined what `[LibraryClasses]` was earlier](#libraryclasses-section)? Each module can use a set of library classes that were defined earlier in the DSC file, without having to provide the implementation's full path. In turn, this section will grant the module usage of those library classes.

### Hello, World!

Now that we've got the basics out of the way, we can create a folder at the root of the EDK II tree named `HelloPkg` with the following structure:

```
HelloPkg/
├─ HelloPkg.dsc
├─ Hello/
│  ├─ Hello.c
│  ├─ Hello.inf
```

#### The boring files

The DSC file would look like this:

<details>
  <summary>Click to expand</summary>

  ```ini
  [Defines]
    PLATFORM_NAME                  = HelloPlatform
    PLATFORM_GUID                  = 5A2107BA-0058-44CF-82DD-925EB344503D
    PLATFORM_VERSION               = 1.0
    DSC_SPECIFICATION              = 0x00010005
    OUTPUT_DIRECTORY               = Build/SnakePkg
    SUPPORTED_ARCHITECTURES        = X64|IA32
    BUILD_TARGETS                  = DEBUG|RELEASE
    SKUID_IDENTIFIER               = DEFAULT

  [LibraryClasses]
    UefiApplicationEntryPoint|MdePkg/Library/UefiApplicationEntryPoint/UefiApplicationEntryPoint.inf
    UefiLib|MdePkg/Library/UefiLib/UefiLib.inf
    UefiBootServicesTableLib|MdePkg/Library/UefiBootServicesTableLib/UefiBootServicesTableLib.inf
    MemoryAllocationLib|MdePkg/Library/UefiMemoryAllocationLib/UefiMemoryAllocationLib.inf
    BaseMemoryLib|MdePkg/Library/BaseMemoryLibRepStr/BaseMemoryLibRepStr.inf
  !if $(TARGET) == DEBUG
    DebugLib|MdePkg/Library/UefiDebugLibConOut/UefiDebugLibConOut.inf
    DebugPrintErrorLevelLib|MdePkg/Library/BaseDebugPrintErrorLevelLib/BaseDebugPrintErrorLevelLib.inf
  !else
    DebugLib|MdePkg/Library/BaseDebugLibNull/BaseDebugLibNull.inf
  !endif
    BaseLib|MdePkg/Library/BaseLib/BaseLib.inf
    PcdLib|MdePkg/Library/BasePcdLibNull/BasePcdLibNull.inf
    RegisterFilterLib|MdePkg/Library/RegisterFilterLibNull/RegisterFilterLibNull.inf
    PrintLib|MdePkg/Library/BasePrintLib/BasePrintLib.inf
    DevicePathLib|MdePkg/Library/UefiDevicePathLib/UefiDevicePathLib.inf
    UefiRuntimeServicesTableLib|MdePkg/Library/UefiRuntimeServicesTableLib/UefiRuntimeServicesTableLib.inf
    StackCheckLib|MdePkg/Library/StackCheckLibNull/StackCheckLibNull.inf

  [Components]
    HelloPkg/Hello/Hello.inf

  [PcdsFixedAtBuild]
  !if $(TARGET) == DEBUG
    gEfiMdePkgTokenSpaceGuid.PcdDebugPropertyMask|0xFF
  !endif
  ```
</details>

And the `Hello.inf` would look like this:

<details>
  <summary>Click to expand</summary>

  ```ini
  [Defines]
    INF_VERSION                     = 1.25
    BASE_NAME                       = Hello
    FILE_GUID                       = DB7F815D-B423-49DA-9676-CA11FFD038EB
    MODULE_TYPE                     = UEFI_APPLICATION
    VERSION_STRING                  = 1.0
    ENTRY_POINT                     = UefiMain

  [Sources]
    Hello.c

  [Packages]
    MdePkg/MdePkg.dec
    MdeModulePkg/MdeModulePkg.dec

  [LibraryClasses]
    UefiApplicationEntryPoint
    UefiLib
    DebugLib
    UefiBootServicesTableLib
    UefiRuntimeServicesTableLib
    MemoryAllocationLib
    BaseMemoryLib
  ```
</details>

#### Hello, World!

The part that you've been waiting for... printing the famous "Hello, World!" message to ConOut!

After writing the following to `HelloPkg/Hello/Hello.c`:

```c
#include <Uefi.h>

#include <Library/UefiLib.h>
#include <Library/DebugLib.h>

EFI_STATUS
EFIAPI
UefiMain(
  IN EFI_HANDLE        ImageHandle,
  IN EFI_SYSTEM_TABLE  *SystemTable
) {
  Print(L"Hello, World!\n");
  CpuDeadLoop(); // So we don't immediately fall back to the Boot Menu
  return EFI_SUCCESS;
}

```

We can finally build our application:

```
build -p HelloPkg/HelloPkg.dsc -a X64 -b DEBUG -t GCC5
```

Here, `-p` denotes **the platform we want to build** (we point to our DSC file `HelloPkg.dsc`), `-a` is **the architecture we target**, `-b` **the build target**, and `-t` **the toolchain**. Since I am building under Linux, I'll use GCC, known as `GCC5` in EDK II terminology.

After running the command, you should get something along those lines:

![A screenshot of the EDK II build tool's output, showcasing a successful compilation of the Hello World UEFI application](./edk2-build-output.png)

We did it! The UEFI application should now be at `/Build/HelloPkg/DEBUG_GCC5/X64/Hello.efi`, as shown in the screenshot below:

![A screenshot of the EDK II build folder after compilation of the Hello World UEFI application](./edk2-build-folder.png)

We can confirm that this is a UEFI application by running:

```bash
file ./Build/HelloPkg/DEBUG_GCC5/X64/Hello.efi
```

![A screenshot of the result of the `file` command on the compiled UEFI application](./file-hello-efi-output.png)

Indeed, it shows up as `PE32+ executable for EFI (application)` with the correct architecture `x86-64`.

Awesome, but does it work? Let's try it with QEMU.

First, let's make a directory in `X64` named `ESP` with a child folder `EFI`, in which we'll create a folder named `BOOT`; then we'll then move our `Hello.efi` to `ESP/EFI/BOOT/BOOTX64.EFI`.

Last but not least, let's run QEMU with the following command:

```bash
qemu-system-x86_64 \
  -machine q35 \
  -drive if=pflash,format=raw,readonly=on,file="/usr/share/OVMF/x64/OVMF_CODE.4m.fd" \
  -drive if=pflash,format=raw,file="/usr/share/OVMF/x64/OVMF_VARS.4m.fd" \
  -drive format=raw,file=fat:rw:"~/Documents/Programming/UEFI/edk2/Build/HelloPkg/DEBUG_GCC5/X64/ESP" \
  -m 512M -net none -vga std -accel tcg
```

We get the following output in ConOut:

![A screenshot of the QEMU output after running our UEFI application, showing "Hello, World!" on the screen](./qemu-output.png)

It does indeed work, and calls `CpuDeadloop()` causing the guest VM to halt and letting us see the message on the screen!

With our high-level UEFI component overview, and our mandatory Hello World application written, developing SnakePkg will be a piece of cake!

## Our model

To make any type of maintainable project, no matter its size, one should always think about its model; I define the word "model" in this context as:

- The project's main goal
- Its dependencies
- Potential algorithms/techniques to implement

You might think that its awkward to introduce it now, however I'd like to think it makes sense to introduce it now: that way, we can first learn the basics as done **earlier**, to then have the most optimal thinking model, therefore aiming to make optimal decisions regarding the project's architecture.

Now is the right time to define our model:

### Visual and gameplay-wise:

- We must have a grid the snake can move in:
    - One that's reasonably sized so that the game feels enjoyable to play
- We must have a green-colored snake (duh) which will move in the aforementioned grid
- We can display an image in the background to "enlive" to the application

### Internals-wise

- We must make middleware(s) that handles such errors cleanly
    - UEFI APIs tend to depend a lot on returning `EFI_STATUS` values
    - Writing several `if (EFI_ERROR(Status))` error-handling clauses will make the code feel clunky and messy
- We must avoid using the heap whenever possible (especially given our environment)
- We must easily debug our code (_hint hint EDK2Code and LLDB_)

With our model in mind, we're ready to start!

## Debugging our app

I've teased setting up LLDB as well as using EDK2Code to set up clangd and to give us a bunch of QoL features.

Now that we're actually developing something serious, it's time to reveal how those are installed!

### EDK2Code

We're starting with the easiest and most important one.

According to Intel, [EDK2Code](https://github.com/intel/Edk2Code/) is an extension "designed to improve the development experience for engineers working with the EDK2 (UEFI) codebase"

Indeed, the extension is exactly as advertised, the steps to set it up are trivial:

1. Download the latest VSIX file from [the releases tab](https://github.com/intel/Edk2Code/releases/)
2. Install it in any VSCode-based IDE (such as the awesome VSCodium)
3. **Build your project**
4. Hit `Ctrl + Shift + P` and type `EDK2: Rebuild index database`
5. Select the EDK II `Build` folder, and in the next menu, your project

This automatically sets up clangd, and a bunch of other useful things helpful for development (like "Go-tos" in DSC or INF files, and syntax highlighting in the latter).

### LLDB

Now this is where things get technical; I couldn't find much resources about setting the former for **UEFI development** (It's a niche domain so it makes sense).

Therefore, with the help of the [LLDB Python API](https://lldb.llvm.org/python_api.html), I managed to set up the following Python script:

<details>
  <summary>Click to expand</summary>

```py
#!/usr/bin/env python3

# You won't believe how much time this took me

import lldb
import threading
import sys
import re
import os
import time

def parse_image_base_from_log(log_file):
    if not log_file:
        return None

    with open(log_file, 'r', errors='ignore') as f:
        content = f.read()
        pattern = re.compile(r'LoadedImage\-\>ImageBase[:\s]+0x([0-9A-Fa-f]+)+\n', re.IGNORECASE)
        match = pattern.search(content)
        if match:
            return f"0x{match.group(1)}"

    return None

def load_symbols_at_base(debugger, image_base):
    target = debugger.GetSelectedTarget()

    if not target.IsValid():
        print("No valid target")
        return False

    base_addr = int(image_base, 16)
    error = lldb.SBError()
    module = target.AddModule("Snake.debug", None, None)

    if not module.IsValid():
        print(f"Failed to add module")
        return False

    print(f"Loading symbols at ImageBase {image_base}")

    for section in module.section_iter():
        section_name = section.GetName()
        section_addr = section.GetFileAddress()

        if section_addr != lldb.LLDB_INVALID_ADDRESS:
            load_addr = base_addr + section_addr
            target.SetSectionLoadAddress(section, load_addr)

    return True

def wait_and_load_symbols(debugger, log_file, timeout):
    print(f"Waiting for ImageBase in {log_file}")

    start_time = time.time()

    while time.time() - start_time < timeout:
        image_base = parse_image_base_from_log(log_file)
        if image_base:
            print(f"Detected ImageBase: {image_base}")
            return load_symbols_at_base(debugger, image_base)

    print("Missed ImageHandle log")
    return False

def auto_load_symbols(debugger, command, result, internal_dict):
    args = command.split()
    log_file = args[0] if len(args) > 0 else None
    timeout = int(args[1]) if len(args) > 1 else 10

    if not log_file:
        print("Cannot find debug.log")
        print("Usage: auto_load_symbols <log_file> [timeout]")
        return

    print("Running watcher in separate thread...")
    threading.Thread(target=wait_and_load_symbols, args=(debugger, log_file, timeout)).start()

def __lldb_init_module(debugger, internal_dict):
    debugger.HandleCommand(
        'command script add -f lldb_uefi_helper.auto_load_symbols auto_load_symbols'
    )
```
</details>

This script essentially registers a command `auto_load_symbols` that takes in 2 arguments:

- `<log_file>`: the output of the VM piped into a file (where we'll grab the application's image base from)
- `[timeout]`: self-explainatory 

The script then periodically performs a regex search with the pattern `LoadedImage\-\>ImageBase[:\s]+0x([0-9A-Fa-f]+)+\n` to grab the image base log our app will output after it gets loaded.

Funnily enough, this is the biggest roadblock when debugging a UEFI application; the debugger simply can't guess the image base!

To automate this even further, we'll make a `.vscode` folder with two files:

`.vscode/launch.json`

<details>
  <summary>Click to expand</summary>

```json
{
    "version": "0.2.0",
    "configurations": [
        {
            "name": "64-bit UEFI Debug App",
            "type": "lldb-dap",
            "request": "attach",
            "program": "${workspaceFolder}/../Build/SnakePkg/DEBUG_GCC5/X64/SnakePkg/Snake/Snake/DEBUG/Snake.dll",
            "preLaunchTask": "Launch QEMU with Debug",
            "postDebugTask": "Kill QEMU",
            "attachCommands": [
                "gdb-remote localhost:1234"
            ],
            "preRunCommands": [
                "command script import \"${workspaceFolder}/lldb_uefi_helper.py\"",
                "continue",
            ],
            "postRunCommands": [
                "auto_load_symbols ${workspaceFolder}/../Build/SnakePkg/DEBUG_GCC5/X64/debug.log 10"
            ]
        }
    ]
}
```
</details>

and `.vscode/tasks.json`

<details>
  <summary>Click to expand</summary>

```json
{
    "version": "2.0.0",
    "tasks": [
        {
            "label": "Launch QEMU with Debug",
            "type": "shell",
            "command": "${workspaceFolder}/Scripts/run.sh",
            "args": ["X64", "DEBUG"],
            "isBackground": true,
            "options": {
                "cwd": "${workspaceFolder}/Scripts"
            },
            "problemMatcher": {
                "pattern": {
                    "regexp": "^$"
                },
                "background": {
                    "activeOnStart": true,
                    "beginsPattern": ".",
                    "endsPattern": "Starting QEMU"
                }
            }
        },
        {
            "label": "Kill QEMU",
            "type": "shell",
            "command": "pkill",
            "args": ["-9", "qemu-system"],
            "problemMatcher": [],
            "presentation": {
                "echo": true,
                "reveal": "silent",
                "focus": false,
                "panel": "shared",
                "showReuseMessage": false,
                "clear": false
            }
        },
    ]
}
```
</details>

In essence, when we press the fancy debug button in the VS Code debugging pane, it will automatically build the SnakePkg package, and launch QEMU, and automatically attach LLDB to the latter, loading the symbols using `auto_load_symbols`, as soon as our app outputs its base address in `ConOut`, with a timeout of 10 seconds.

Here's how our app would print its base address:

```c
EFI_STATUS                    Status;
EFI_LOADED_IMAGE_PROTOCOL     *LoadedImage;

Status = gBS->OpenProtocol(
  ImageHandle,
  &gEfiLoadedImageProtocolGuid,
  (VOID **)&LoadedImage,
  ImageHandle,
  NULL,
  EFI_OPEN_PROTOCOL_GET_PROTOCOL
);
ASSERT_EFI_ERROR(Status);

Print(L"LoadedImage->ImageBase: 0x%p\n", LoadedImage->ImageBase);

Status = gBS->CloseProtocol(
  ImageHandle,
  &gEfiLoadedImageProtocolGuid,
  ImageHandle,
  NULL
);
ASSERT_EFI_ERROR(Status);

```

We "open" a protocol with `EFI_BOOT_SERVICES->OpenProtocol` for our own application, which is **DIFFERENT** than "locating" a protocol using `EFI_BOOT_SERVICES->LocateProtocol`, as the latter will use another component's version of that protocol, which is NOT linked to our `EFI_HANDLE`.

![A screenshot of a the UEFI 2.11 specification regarding `OpenProtocol` and `LocateProtocol`](./uefi_spec_gbs_protocols.png)

_Source: https://uefi.org/specs/UEFI/2.11/07_Services_Boot_Services.html#protocol-handler-services_

## Graphics in all of this

With that out of the way, what really remains is making Snake, which is a game. A game requires graphics, obviously. The UEFI specification allows us to use the [Graphics Output Protocol](https://uefi.org/specs/UEFI/2.11/12_Protocols_Console_Support.html#efi-graphics-output-protocol):

```c
typedef struct EFI_GRAPHICS_OUTPUT_PROTCOL {
 EFI_GRAPHICS_OUTPUT_PROTOCOL_QUERY_MODE     QueryMode;
 EFI_GRAPHICS_OUTPUT_PROTOCOL_SET_MODE       SetMode;
 EFI_GRAPHICS_OUTPUT_PROTOCOL_BLT            Blt;
 EFI_GRAPHICS_OUTPUT_PROTOCOL_MODE           *Mode;
} EFI_GRAPHICS_OUTPUT_PROTOCOL;
```

We're interested in `EFI_GRAPHICS_OUTPUT_PROTCOL->Blt`, which allows efficient block transfering to the framebuffer (`EFI_GRAPHICS_OUTPUT_PROTOCOL_MODE->FrameBufferBase`), and the pointer `EFI_GRAPHICS_OUTPUT_PROTCOL->Mode` which allows us to get information about the current mode GOP is in.

We can access the latter with `mInfo = mGop->Mode->Info`, giving us these properties:

```c
typedef struct {
 UINT32                    Version;
 UINT32                    HorizontalResolution;
 UINT32                    VerticalResolution;
 EFI_GRAPHICS_PIXEL_FORMAT PixelFormat;
 EFI_PIXEL_BITMASK         PixelInformation;
 UINT32                    PixelsPerScanLine;
} EFI_GRAPHICS_OUTPUT_MODE_INFORMATION;
```

We only care about `HorizontalResolution` and `VerticalResolution` for properly scaling the grid to screens of various sizes.

We can write the following:

In `Graphics.h`

```c
#ifndef __GRAPHICS_H__
#define __GRAPHICS_H__

...

extern EFI_GRAPHICS_OUTPUT_PROTOCOL           *gGop;
extern EFI_GRAPHICS_OUTPUT_MODE_INFORMATION   *gGopInfo;
extern EFI_HII_IMAGE_PROTOCOL                 *gHiiImage;
extern EFI_HII_HANDLE                         gHiiHandle;
extern UINTN                                  gMiddleScreenX;
extern UINTN                                  gMiddleScreenY;

...

BOOLEAN
InitGfx(
  VOID
);
```

and in `Graphics.c`:

```c
EFI_GRAPHICS_OUTPUT_PROTOCOL            *gGop;
EFI_GRAPHICS_OUTPUT_MODE_INFORMATION    *gGopInfo;
STATIC EFI_GRAPHICS_OUTPUT_BLT_PIXEL    *mBackBuffer;
EFI_HII_IMAGE_PROTOCOL                  *gHiiImage;
EFI_HII_HANDLE                          gHiiHandle;
STATIC EFI_HII_DATABASE_PROTOCOL        *mHiiDatabase;
STATIC UINTN                            mBackBufferLen;
UINTN                                   gMiddleScreenX;
UINTN                                   gMiddleScreenY;

BOOLEAN
InitGfx(
  VOID
)
{
  EFI_STATUS Status;
  EFI_HII_PACKAGE_LIST_HEADER   *PackageListHeader;

  Status = gBS->OpenProtocol (
    gImageHandle,
    &gEfiHiiPackageListProtocolGuid,
    (VOID **)&PackageListHeader,
    gImageHandle,
    NULL,
    EFI_OPEN_PROTOCOL_GET_PROTOCOL
  );
  ASSERT_EFI_ERROR(Status);

  Status = gBS->LocateProtocol(
    &gEfiHiiImageProtocolGuid,
    NULL,
    (VOID **)&gHiiImage
  );
  ASSERT_EFI_ERROR(Status);

  Status = gBS->LocateProtocol(
    &gEfiHiiDatabaseProtocolGuid,
    NULL,
    (VOID **)&mHiiDatabase
  );
  ASSERT_EFI_ERROR(Status);

  Status = gBS->LocateProtocol(
    &gEfiGraphicsOutputProtocolGuid,
    NULL,
    (VOID **)&gGop
  );
  ASSERT_EFI_ERROR(Status);

  Status = mHiiDatabase->NewPackageList(
    mHiiDatabase,
    PackageListHeader,
    NULL,
    &gHiiHandle
  );
  ASSERT_EFI_ERROR(Status);

  gGopInfo = gGop->Mode->Info;
  mBackBufferLen = gGopInfo->HorizontalResolution * gGopInfo->VerticalResolution * sizeof(EFI_GRAPHICS_OUTPUT_BLT_PIXEL);
  mBackBuffer = AllocateZeroPool(mBackBufferLen);
  ASSERT(mBackBuffer);

  gMiddleScreenX = (gGopInfo->HorizontalResolution / 2) - 1;
  gMiddleScreenY = (gGopInfo->VerticalResolution / 2) - 1;

  return TRUE;
}
```

Essentially, we allocate a backbuffer which we will use to avoid screen tearing (GOP doesn't really help much), and we calculate the middle coordinates of the screen `gMiddleScreenX` and `gMiddleScreenY`. Simple and straightforward!

## Game logic

Now that the graphics are set up, it's time to bring the Snake game to life. The core mechanics live in [`GameLogic.c`](https://github.com/AstonishedLiker/SnakePkg/blob/main/Snake/GameLogic.c):

- The game grid is just a simple 1D array of type [`GRID_MATRIX`](https://github.com/AstonishedLiker/SnakePkg/blob/main/Snake/GameLogic.h#L18), where each [`GRID_CELL`](https://github.com/AstonishedLiker/SnakePkg/blob/main/Snake/GameLogic.h#L17) can be either empty (cell is `0`), filled with a snake segment [(cell is `1`)](https://github.com/AstonishedLiker/SnakePkg/blob/main/Snake/GameLogic.h#L14), or hold an apple [(cell is `2`)](https://github.com/AstonishedLiker/SnakePkg/blob/main/Snake/GameLogic.h#L15).

- The snake itself is stored as a list of cell indices, which makes movement and collision checks straightforward. Apple placement is handled by a fixed-seed (`13371337`) XorShift32 PRNG, so they spawn in the same spots every time, deterministically random, if you will. While generating a random seed is possible, I just didn't bother in this case.

- Input is captured by [`QueryLastKeystroke`](https://github.com/AstonishedLiker/SnakePkg/blob/main/Snake/GameLogic.c#L32), which reads arrow key presses from the UEFI console using a double-read loop to make sure the moves register instantly (and not 1 cycle late!!).

- For visuals, [`DrawGrid`](https://github.com/AstonishedLiker/SnakePkg/blob/main/Snake/GameLogic.c#L98) handles rendering the grid, snake, and apple, using the display's resolution provided by GOP as previously mentioned (with the constant [`CELL_PERCENTAGE_SCREEN_OCCUPANCY`](https://github.com/AstonishedLiker/SnakePkg/blob/main/Snake/GameLogic.h#L5) set to 3%), while [`DrawScene`](https://github.com/AstonishedLiker/SnakePkg/blob/main/Snake/GameLogic.c#L177) layers on the [TianoCore bitmap that appears at boot on OVMF builds](https://raw.githubusercontent.com/AstonishedLiker/SnakePkg/refs/heads/main/Snake/Assets/Logo.bmp), as an easter egg that references EDK-II, what we're using to make SnakePkg!

- [`UpdateSnake`](https://github.com/AstonishedLiker/SnakePkg/blob/main/Snake/GameLogic.c#L263) moves the snake forward based on the current direction, checks for collisions with the grid edges or the snake's own body, and handles apple consumption by growing the snake and increasing the score.

In the end, everything comes together in the [`RunGameLogic`](https://github.com/AstonishedLiker/SnakePkg/blob/main/Snake/GameLogic.c#L333) main loop, which initializes the snake and the first apple, processes input to update direction, updates the game state, and renders the scene. The game also ramps up the speed as your score climbs! Though I'll admit, that part's a bit messy, floating point arithmetic isn't exactly UEFI's strong suit (Floating Point units are disabled, sadly).

I would've linked the code here, but it's hundreds of lines long, and would ruin the reading experience.

Feel free to check the repository though: https://github.com/AstonishedLiker/SnakePkg

## The end product

We can successfully debug SnakePkg within VS Code:

<video controls>
  <source src="ovmf_snake_debugging.mp4" type="video/mp4">
  Your browser doesn't seem to support embedded videos!
</video>

We're also able to play the game normally!

<video controls>
  <source src="ovmf_snake_gameplay.mp4" type="video/mp4">
  Your browser doesn't seem to support embedded videos!
</video>

...on real hardware!!

<video controls>
  <source src="snakepkg_on_thinkpad.mp4" type="video/mp4">
  Your browser doesn't seem to support embedded videos!
</video>

## Conclusion

**Conclusion**

With SnakePkg now running on both QEMU and real hardware, we proved that UEFI development is not just about theory. The project started with basic EDK II concepts, moved through impossible-at-first debugging with LLDB and EDK2Code, and ended with a working game using the Graphics Output Protocol!

This was just the beginning. The skills and tools we built here apply to bigger challenges, like security research or custom firmware projects... The code is open, the process is documented, and the door is wide open for anyone willing to dive in.

Until we meet again!
