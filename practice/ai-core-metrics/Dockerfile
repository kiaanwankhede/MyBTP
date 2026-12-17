# Base image with Python
FROM python:3.11
# Folders for the code, the input data and the model
RUN mkdir -p /app/src/ /app/data/ /app/model/
COPY main.py /app/src/
COPY requirements.txt /app/src/
RUN pip3 install -r /app/src/requirements.txt
# SAP AI Core runs the container as a non-root user
RUN chgrp -R 65534 /app && \
    chmod -R 777 /app
