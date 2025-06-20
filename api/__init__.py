# Configurações PyTorch para Vercel
import os
os.environ["TORCH_HOME"] = "/tmp/.torch"
os.environ["OMP_NUM_THREADS"] = "1" 
os.environ["MKL_NUM_THREADS"] = "1"