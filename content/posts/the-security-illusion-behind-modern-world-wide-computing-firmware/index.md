+++
title = "The world-wide security illusion behind modern computing firmware"
description = "Your computer is secure. Right?"
date = "2026-09-08T01:07:02.000+01:00"
toc = true
tags = ["edk2", "uefi", "firmware", "ami", "phoenix", "insyde"]
+++

<!-- ![Badge](https://hitscounter.dev/api/hit?url=https%3A%2F%2Fhexaliker.fr%2Fposts%2Fthe-security-illusion-behind-modern-world-wide-computing-firmware&label=views+%28day+%2F+all+time%29+&icon=eye-fill&color=%232362a0&message=&style=for-the-badge&tz=UTC) -->

## What's a computer?

> **Computer** (noun)
>
> _An electronic machine that is used for storing, organizing, and finding words, numbers, and pictures, for doing calculations, and for controlling other machines._
>
> Source: [dictionary.cambridge.org](https://dictionary.cambridge.org/dictionary/english/computer)

Computers in the modern age come in many forms, from desktops and laptops to smartphones and increasingly a wide range of other connected devices. Beneath many of them lies a common piece of infrastructure that most end users never think about: firmware.

On PCs, that firmware is overwhelmingly based on UEFI, and even Android is beginning to embrace the same architecture. In late 2024, [Google began bringing its Generic Bootloader (GBL) to real ARM64 hardware](https://source.android.com/docs/core/architecture/bootloader/generic-bootloader), an EFI application designed to sit on top of UEFI-compliant platform firmware.

According to Microsoft, the number of monthly active Windows devices recently surpassed [1.6 billion](https://www.microsoft.com/en-us/investor/events/fy-2026/earnings-fy-2026-q3), with [1 billion devices](https://www.theverge.com/news/869889/microsoft-windows-11-1-billion-users) running Windows 11.

That puts the scale into perspective: UEFI is already the firmware foundation of at least a billion Windows 11 devices, alongside the enormous installed base of other Windows systems and PCs running other operating systems like macOS, GNU/Linux et al.

## Your computer is secure. Right?

> ![A screenshot of InsydeH2O's Page on Insyde Software's website](./insydeh2o-marketing.png)
> _Source: https://www.insyde.com/products/insydeh2o/_<br/>
> _Date: 07/09/2026_

Modern UEFI-compliant firmware typically implements a variety of security mechanisms, whether that would be Secure Boot, TPM 2.0 support, measured boot and signed firmware updates. Those are the very same features that end users all benefit from and recognize, which is why they are all advertised on IBV websites, like Insyde Software's in the screenshot above.

And if a vulnerability were to be found, a new CVE would be appended in the CVE database, the publication initiated by a CNA (CVE Numbering Authority), on behalf of an IBV (Independent BIOS Vendor). The CNA may very well be the IBV itself.

All of this seems like modern security infrastructure; this, however, raises an important question. How much do we actually know about the software establishing the foundation for all of this?

## UEFI firmware, not just a single component

![A screenshot of Gigabyte's Q-Flash Firmware Updating Utility](./gigabyte-qflash.png)

The typical user interacts with their computer through the intermediary of their operating system (OS), where you can perform various tasks like browsing the web, playing video games, editing stylesheets, etc. A knowledgeable user might say that this OS is loaded by the "BIOS", a loose and misemployed term referring to firmware, similar to how one might say "Google" instead of "Chrome".

Indeed, UEFI firmware typically follows the model below:

* **Security (SEC) Phase**, performs the earliest processor and platform initialization and establishes the temporary execution environment used by the firmware.
* **Pre-EFI Initialization (PEI) Phase**, initializes enough of the platform to establish permanent memory and prepares the system for the Driver Execution Environment.
* **Driver Execution Environment (DXE) Phase**, loads and executes the majority of UEFI drivers and firmware services required to initialize the platform and expose hardware to later stages.
* **Boot Device Selection (BDS) Phase**, determines which boot option should be executed, typically loading an operating-system bootloader or another UEFI application.
* **Transient System Load (TSL) Phase**, transfers control from the firmware environment to the operating system's bootloader (like GRUB) and ultimately the operating system itself.
* **Runtime (RT) Phase**, provides the operating system with UEFI runtime services that remain available after the OS has taken control of the machine.
* **After Life (AL) Phase**, represents the state after the operating system has terminated or otherwise ceased using the UEFI runtime environment.

These phases are defined by the UEFI Platform Initialization (PI) architecture, and they already demonstrate why referring to "the BIOS" as a single piece of software can be misleading. The firmware is instead a collection of components executing at different stages of the platform's initialization, with different responsibilities, privileges, and lifetimes.

And even this model is a simplification!

A modern commercial firmware image can contain code originating from the silicon vendor, TianoCore/EDK II, an independent BIOS vendor (IBV) such as AMI, Insyde, or Phoenix, the original equipment manufacturer (OEM), the original design manufacturer (ODM), and numerous third-party vendors. These components may include PEI modules, DXE drivers, SMM drivers and handlers, ACPI tables, UEFI applications, firmware-update mechanisms, hardware-specific libraries, and proprietary binaries.

What the end user calls "the firmware" is therefore not a single program in the conventional sense, but rather an ecosystem of software, assembled for a particular platform and ultimately stored together in the system's non-volatile firmware storage, commonly an SPI flash chip soldered onto the motherboard.

This distinction becomes important when discussing security; a vulnerability in one small DXE driver or SMM handler can potentially undermine security properties established by entirely different parts of the platform. The presence of Secure Boot, a TPM, or signed firmware, despite what their names might imply, does not inherently establish that every component participating in the boot process is correctly implemented.

The question, then, is not merely whether modern computers have security mechanisms.

The more interesting question is: how much confidence do we actually have in the software implementing them?

## Who actually wrote your firmware?

> ![A diagram of the UEFI firmware supply chain. Reference implementations, IBVs, ODMs, and OEMs, with each layer linking to the next.](./uefi-supply-chain.png)
> _Source: [Roots of Trust and Attestation | Trammell Hudson](https://media.hardwear.io/roots-of-trust-and-attestation/)_

It is common to assume that the manufacturer of your computer, be it Dell, Acer, HP, or another OEM, is the one who developed the entirety of its firmware. But this is most often not the case!

A modern firmware image can be more accurately described as the end product of a supply chain. A silicon vendor may provide chipset- and processor-specific code. An IBV provides much of the underlying firmware framework. An ODM may integrate and customize it for a particular motherboard design, while the OEM adds its own platform-specific functionality. Third-party components can be introduced at almost any stage.

Even the open-source foundations involved in this process do not necessarily tell us much about the final product. TianoCore EDK II, for example, provides a substantial collection of UEFI and PI implementations, libraries, drivers, and infrastructure. But a commercial firmware image built upon EDK II can contain vast amounts of proprietary code that was never present in the upstream project.

It is important to understand that **"based on EDK II" does not mean "security-tested like EDK II"**. Even if a particular upstream component has undergone extensive testing, that says little about the proprietary layers subsequently added by an IBV, ODM, or OEM. These layers may receive substantially less publicly visible security scrutiny.

The scale of vulnerabilities such as LogoFAIL, which affected firmware from multiple major IBVs and OEMs, clearly illustrates how security problems in these proprietary layers can propagate across a large portion of the computing ecosystem.

On the other hand, BlackLotus approaches this from a different angle: it targets [CVE-2022-21894](https://nvd.nist.gov/vuln/detail/cve-2022-21894), a Secure Boot bypass patched by Microsoft in January 2022, and it works precisely because Secure Boot's validity check only asks "is this binary signed by a trusted key", and not "does this binary behave safely".

ESET researchers [found the bootkit could bypass UEFI Secure Boot](https://www.eset.com/us/about/newsroom/research/eset-research-analyzes-blacklotus-a-uefi-bootkit-that-can-bypass-uefi-secure-boot-on-fully-patched-systems/) and run on fully up-to-date Windows 11 systems, because the vulnerable, validly signed binaries it relies on had never been added to the UEFI revocation list (`dbx`).

And this raises another question: if a firmware image is assembled from components originating from so many different parties, how can we reliably determine what is actually inside it?

## What's actually inside your firmware?

![A screenshot of a Windbond SPI flash chip .](./spi-chip.jpeg)

If a modern firmware image can contain code from all of these different parties, what is actually inside the firmware sitting on your computer?

The answer is surprisingly difficult to obtain!

Unlike a conventional operating system, where an administrator can usually query an installed package database, inspect executable files, and determine which software is installed, firmware generally provides no equivalent mechanism for obtaining a complete inventory of its components. The firmware image itself is available to the manufacturer and, in many cases, can be extracted by the end user. But turning that binary image into an accurate software inventory is a very different matter.

A typical UEFI firmware image is not a single executable, it is a collection of firmware volumes containing files identified by GUIDs, with individual modules potentially being PE32, TE images, raw data, compressed sections, or other firmware-specific constructs. Those modules can themselves depend on libraries and functionality supplied elsewhere in the image.

To a firmware researcher, tools such as [UEFITool](https://github.com/LongSoft/UEFITool/) can make this structure relatively approachable. To the average user, however, a firmware update is effectively a black box.

Even identifying the origin of a particular module can be difficult. A module may have a descriptive name, a GUID, a version number, or other metadata, but none of these necessarily provides a complete picture of where its source code came from, which upstream version it was derived from, or what modifications were made before it reached the final firmware image.

This is where the concept of a [Software Bill of Materials (SBOM)](https://www.cisa.gov/topics/information-communications-technology-supply-chain-security/sbom) becomes relevant.

An SBOM is, in simple terms, an inventory of the software components making up a product. For conventional software, this can include the names and versions of packages, their dependencies, and information about their suppliers. In principle, the same concept can be applied to firmware.

A sufficiently detailed firmware SBOM could tell a researcher that a particular firmware image contains, for example, a specific version of an EDK II component, a particular silicon-vendor library, an IBV-developed module, and several third-party components. It could also provide enough provenance information to determine which party is responsible for each component.

_That would be extremely valuable when a vulnerability is discovered!_

Suppose a vulnerability is found in a particular library. If the firmware's SBOM identifies that library and its exact version, determining which products are potentially affected becomes considerably easier. Without that information, researchers may instead have to obtain firmware images from individual vendors, reverse-engineer them, locate the vulnerable component, and determine whether it is actually present.

Firmware vulnerabilities can persist across product generations because OEMs and ODMs frequently reuse the same underlying components. A single vulnerable component can therefore appear in firmware images from many seemingly unrelated computers.

There is, however, an important limitation: _An SBOM is not a security guarantee!_

Knowing that a firmware image contains a particular component does not tell us whether that component is secure; it tells us what is there, not whether it has been correctly implemented, adequately tested, or configured safely.

That distinction is why an accurate inventory is paramount: one cannot meaningfully assess the security of a software supply chain if one cannot reliably determine what software is in the product.

## How do you test all of this?

We have established that the firmware is a huge collection of components from different sources. We don't necessarily have a complete public inventory of those components.

However, for the components we do know about, it is important to establish whether they are secure.

From the publicly available TianoCore EDK II, one may notice a significant amount of unit testing put in place for parsing and cryptographic functions, most notably [PRNG Generation](https://github.com/tianocore/edk2/blob/2485aee40c6b8c8ea535500b56da684c9e63c178/CryptoPkg/Test/UnitTest/Library/BaseCryptLib/RandTests.c#L22), [Secure Boot Variable Updates](https://github.com/tianocore/edk2/blob/2485aee40c6b8c8ea535500b56da684c9e63c178/SecurityPkg/Library/SecureBootVariableLib/UnitTest/SecureBootVariableLibUnitTest.c#L299), [Authenticode for Secure Boot](https://github.com/tianocore/edk2/blob/2485aee40c6b8c8ea535500b56da684c9e63c178/CryptoPkg/Test/UnitTest/Library/BaseCryptLib/AuthenticodeTests.c#L948), [Tcg2Dxe](https://github.com/tianocore/edk2/blob/2485aee40c6b8c8ea535500b56da684c9e63c178/SecurityPkg/Tcg/TcgLogTest/README.md?plain=1#L5), [GPT Parsing](https://github.com/tianocore/edk2/blob/2485aee40c6b8c8ea535500b56da684c9e63c178/MdeModulePkg/Library/GptLib/UnitTest/GptLibUnitTest.c#L108), and [Memory Type Range Register handling (MTRR)](https://github.com/tianocore/edk2/blob/2485aee40c6b8c8ea535500b56da684c9e63c178/UefiCpuPkg/Library/MtrrLib/UnitTest/MtrrLibUnitTest.c).

[EDK II also utilizes](https://github.com/tianocore/edk2/blob/2485aee40c6b8c8ea535500b56da684c9e63c178/.github/workflows/codeql.yml) [GitHub's CodeQL](https://codeql.github.com/) to identify certain classes of security vulnerabilities during development. However, UEFI's complex architecture, notably its extensive use of protocols and variables, can limit the effectiveness of such analysis.

Hardware-in-the-loop testing (HIL) can provide yet another layer of assurance by executing firmware on representative physical platforms and exercising interactions with real hardware. However, the extent to which commercial firmware vendors employ such testing internally, and how comprehensive that testing is, is generally not publicly documented. Consequently, even if such testing is performed, its coverage and effectiveness are difficult for an external party to verify.

Once again, transparency becomes an issue. This applies not only to the composition of commercial firmware, but also to how its proprietary components are developed and tested. The end user generally has no independently verifiable way of determining whether the proprietary code written by IBVs, ODMs, silicon vendors, and OEMs has undergone robust testing such as unit testing, static analysis, fuzzing, or hardware-in-the-loop testing.

This does not mean that closed-source software is inherently untrustable, nor that commercial firmware vendors do not perform these forms of testing. The point is that, from the outside, end users have limited means of verifying the extent and quality of that testing. Security claims displayed on the front page of an IBV's flagship solution therefore tell us considerably less than the underlying engineering and assurance processes would.

## The rings your operating system cannot see

> <img src="./detailed-privilege-rings.webp" alt="A diagram of the different privilege rings on x86 architectures, from userland (ring 3) all the way to CSME/PSP (ring -3)." width="400"/>
>
> _Source: [Negative Rings in Intel Architecture: The Security Threats That You’ve Probably Never Heard Of](https://medium.com/swlh/negative-rings-in-intel-architecture-the-security-threats-youve-probably-never-heard-of-d725a4b6f831)_

As one may already be aware, x86 CPUs have something called _privilege rings_, gating access to several instructions and other miscellaneous constructs. 

ARM-based CPUs typically implement a similar system with _Exception Levels (EL)_, with EL3 being an equivalent to SMM, usually called "Secure Monitor".

The lower the ring (or the higher the Exception Level), the more privileged code running inside it is.

For instance, InsydeH2O has a system called _IHISI (Insyde H2O Internal Soft-SMI Interface)_, which allows tools like BIOS Updates to function. For instance, `H2OFFT` (H2O Firmware Flash Tool) may call into those SMIs to read/write the SPI chip from the OS:

![A screenshot of Insyde H2OFFT (also known as H2O Firmware Flash Tool) utilizing IHISI at runtime to prepare the firmware update.](./h2offt_ihisi.png)

One might be surprised to find out that most people do not know about negative rings, the very same rings designed to run security-critical tasks, while also being the platform's Achilles' heel. The code running under those very same negative rings, particularly _Ring -2 (SMM - System Management Mode)_ and _Ring -3 ([Intel Converged Security Manageability Engine](https://en.wikipedia.org/wiki/Intel_Management_Engine) / [AMD Platform Secure Processor](https://en.wikipedia.org/wiki/AMD_Platform_Security_Processor))_ are for the most part closed source on retail devices, and in practice are rarely tested.

The consequences of the lack of testing result in several vulnerabilities, and this isn't a problem specific to any single vendor. Every major IBV has shipped SMM bugs tracing back to the same handful of missing checks:

- **AMI, [CVE-2022-38678 / BRLY-2022-016](https://www.binarly.io/blog/binarly-discovers-vulnerabilities-ami-based-devices)**: a stack buffer overflow in `SmmSmbiosElog`, reachable via a child SMI handler that copies an attacker-controlled buffer and size directly onto the stack, letting the attacker overwrite protected NVRAM variables.

- **AMI, [CVE-2024-33659](https://cvefeed.io/vuln/detail/CVE-2024-33659)**: improper input validation in AptioV, letting a local attacker overwrite arbitrary memory and execute code at SMM level.

- **AMD / AMI, [CVE-2024-21924](https://eclypsium.com/blog/smm-callout-vulnerabilities-in-uefi/)**: an SMM callout, where SMM code jumps to a handler address without confirming it actually lives inside SMRAM, letting OS-level code redirect execution.

- **Phoenix Technologies, [CVE-2024-0762](https://eclypsium.com/blog/ueficanhazbufferoverflow-widespread-impact-from-vulnerability-in-popular-pc-and-server-firmware/)** ("UEFIcanhazbufferoverflow"): an unsafe TPM configuration variable parsed without bounds checking, causing a buffer overflow inside SMM. Notably, having a TPM didn't matter since the firmware parsing its config was the weak link.

- **AMI, [CVE-2025-33043](https://www.heise.de/en/news/AMI-Aptio-BIOS-Rights-expansion-enables-firmware-manipulation-10539520.html)**: improper input validation letting an attacker bypass SMM-based SPI flash write protection. AMI states this was found and fixed under confidentiality back in 2018, but Binarly found it still present and unpatched on shipping devices years later.

What's striking across all five is how repetitive the mistakes are: a length check on the wrong value, a pointer trusted without confirming it doesn't overlap SMRAM, a buffer copied before full validation, or a fix that never propagated downstream to every OEM using the same reference code. None of this requires special mitigations. It's the same bounds-checking and pointer-validation discipline expected of any ring-0 driver, simply inconsistently enforced across the closed-source, rarely-fuzzed codebases that make up the negative rings.

## What we can prove, and what we only assume

By this point, a pattern should be visible

Firmware is signed, but signing tells us who authorized a binary, not whether that binary is correct. Secure Boot is enabled, but its guarantees rest on the assumption that every component involved in enforcing it, from the Authenticode verification path down to the variable store handling `PK`, `KEK`, `db`, and `dbx`, is itself implemented without exploitable flaws, which is likely not the case.

A TPM produces measurements, but a measurement only tells us that a component executed unmodified; it says nothing about whether that component was secure to begin with. A firmware image may be described as "based on EDK II," but as established earlier, that heritage says nothing about the proprietary layers built on top of it. A CVE _may eventually get published_ and a patch _may ship_, but as the AMI case demonstrates, a fix existing somewhere is not the same as that fix reaching every device it should have reached, nor is it the same as the people running affected hardware ever finding out they were exposed.

A signature also assumes the signing key itself stayed private; however, that assumption failed in practice [when MSI was breached in 2023](https://thehackernews.com/2023/05/msi-data-breach-private-code-signing.html); leaked data included firmware image signing keys for 57 PCs and private [Intel Boot Guard](https://edc.intel.com/content/www/us/en/design/ipla/software-development-platforms/client/platforms/alder-lake-desktop/12th-generation-intel-core-processors-datasheet-volume-1-of-2/010/boot-guard-technology/) signing keys used on 116 MSI products! Those Boot Guard keys were believed to affect other vendors as well, including Intel, Lenovo, and Supermicro, since Boot Guard keys are frequently shared or derived across a chip generation rather than unique to a single OEM.

Because the keys are burned into hardware fuses, they cannot be replaced, meaning the boot process they anchor is compromised permanently on affected devices. The realistic threat is that attackers could build malicious firmware that appears entirely valid and runs on numerous systems, not a flaw in the verification logic, but a broken promise.

| ESTABLISHABLE | NOT NECESSARILY ESTABLISHABLE |
|---|---|
| Firmware is signed | The signed firmware is free of vulnerabilities |
| Secure Boot is correctly configured and enforced | Every component enforcing it is correctly implemented |
| A TPM produces measurements | The measured components are themselves secure |
| A component originates from a known vendor | That vendor's implementation received adequate security testing |
| A firmware image is "based on EDK II" | Its proprietary additions were tested to the same standard |
| An Intel Boot Guard key signed this firmware | That key was never exposed to a malicious party |
| A CVE was patched | The patch reached every affected device, and every affected user knows they were exposed |

Do note that this isn't an argument that the mechanisms are worthless. Indeed, Secure Boot meaningfully raises the cost of tampering with the boot chain, and signing prevents a large class of unauthorized modifications.

The problem is that these features only work as advertised under a model where the firmware has no flaws, and as shown above, that's unlikely.

A signature is a statement about authorization, for instance: "this binary was approved by whoever holds the signing key".

It is _not_ a statement about correctness, which would be: "that the approved binary behaves safely under every input it might encounter".

One can conclude that integrity is not correctness, and authorization is not security.

## Closing the gap

Most of what this article has described traces back to the same missing piece, a complete and accurate SBOM.

Knowing exactly which components a firmware image contains, their origin, and their version would not make that code secure, but it would make the rest of this problem manageable. Vulnerable components could be identified across product lines instead of rediscovered independently by every OEM.

The EU's Cyber Resilience Act (CRA) splits its timeline in two: manufacturers must report actively exploited vulnerabilities and severe incidents starting September 11, 2026, while the SBOM obligation itself doesn't become enforceable until full application on December 11, 2027. Both major IBVs have already built SBOM tooling in place. For instance, Insyde's H2OIDE [has generated SPDX/SWID SBOMs since 2023](https://www.insyde.com/news/press-releases/insyde-software-enhances-bios-development-tools-adding-support-for-sbom-software-bill-of-materials/) and now markets this as part of its CRA-compliance tooling. Competitor AMI [launched an SBOM and Vulnerability Management Service](https://www.ami.com/resources/ami-launches-comprehensive-firmware-security-service-through-ami-meridian-platform/) under its Meridian platform in April 2026, producing SPDX/CycloneDX SBOMs for its Aptio and MegaRAC firmware.

However, two problems remain even with a perfect SBOM in hand.

The first is testing. Fuzzing, particularly of SMM and other negative-ring code, targets exactly the bug classes behind the CVEs discussed earlier: missing bounds checks, unvalidated pointers, buffers copied before their size is confirmed.

The second is proof. An IBV or OEM claiming their proprietary code is tested is not the same as that claim being verifiable. Public, or at minimum independently auditable, unit test coverage for these layers would let that claim be checked rather than taken on faith, the same way EDK II's own test suite can already be checked by anyone.

For these problems to be solved, it is paramount that the industry holds its proprietary layers to the same standard it already applies, publicly, to the open ones it's building upon.