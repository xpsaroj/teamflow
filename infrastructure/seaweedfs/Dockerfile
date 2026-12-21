FROM chrislusf/seaweedfs:4.59@sha256:99e4fa17c0e5e449e75faa67957a6216b4c342f9c5ab868474c25d5f028c3aef
RUN mkdir -p /data && chown 1000:1000 /data
COPY infrastructure/seaweedfs/admin.toml /etc/seaweedfs/admin.toml
COPY --chmod=0555 infrastructure/seaweedfs/start.sh /usr/local/bin/teamflow-storage
USER 1000:1000
ENTRYPOINT ["/usr/local/bin/teamflow-storage"]
CMD []
