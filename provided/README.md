# Local challenge files

After cloning, place the three original files in this folder on each laptop. Git ignores these inputs. Keep private AI exports and CVs separate from this folder and outside the repository.

| File | SHA-256 of the original |
|---|---|
| `Horizon_Job_Description (3).pdf` | `dc6535b75e339549f9843a0bba3a2b62c4e66332f341601ce12407092946e60b` |
| `Horizon_Product_Challenge.pdf` | `4a8b6a92d0a8a3e6f448f21747fbc77e5397f18c70edcd9c070cc7c0588300c7` |
| `shree_ganesh_polymers_tally.xml` | `7c9022f2cf98cddb76e69f9ce67c0d4ad95668c64fd0a910d7f0d9c39c2f2430` |

In PowerShell, run `Get-FileHash -Algorithm SHA256 -Path provided/*.pdf,provided/*.xml` from the repository root. Identical hashes mean the copies match, even if one laptop displays the letters in uppercase.
